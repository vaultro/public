/**
 * Token Validator - Honeypot & Scam Detection
 *
 * Protege usuários de:
 * - Honeypot tokens (não podem ser vendidos)
 * - High tax tokens (>10% buy/sell tax)
 * - Scam tokens conhecidos
 */
import { truncateDecimals } from '@vaultro/domain/rules';
import { NATIVE_TOKEN_ADDRESS } from '@vaultro/domain/constants/token-lists';
import { API_ENDPOINTS } from '@vaultro/domain/constants';
import { createScopedLogger } from '@/lib/dev-logger';

const logger = createScopedLogger('LIB', 'TokenValidator');

export interface TokenValidationResult {
  safe: boolean;
  warnings: string[];
  details?: {
    isHoneypot: boolean;
    buyTax: number;
    sellTax: number;
    transferTax: number;
    canBuy: boolean;
    canSell: boolean;
  };
}

export class TokenValidator {
  private readonly HONEYPOT_API = `${API_ENDPOINTS.TOKEN}/proxy/honeypot`;
  private readonly MAX_ACCEPTABLE_TAX = 10; // 10%

  // Cache para evitar chamadas repetidas
  private cache: Map<string, { result: TokenValidationResult; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutos

  /**
   * Validar token antes de swap
   */
  async validateToken(tokenAddress: string, chainId: string): Promise<TokenValidationResult> {
    // 1. Check cache
    const cached = this.getCached(tokenAddress, chainId);
    if (cached) {
      logger.info('Using cached validation result', chainId, tokenAddress);
      return cached;
    }

    // 2. Native tokens são sempre safe
    if (this.isNativeToken(tokenAddress)) {
      return this.createSafeResult();
    }

    // 3. Tokens conhecidos e seguros são safe (Stables, Bluechips)
    if (this.isKnownSafeToken(tokenAddress, chainId)) {
      return this.createSafeResult();
    }

    // 4. Check com Honeypot.is API
    try {
      const result = await this.checkHoneypot(tokenAddress, chainId);

      // Cache result
      this.cache.set(this.cacheKey(tokenAddress, chainId), {
        result,
        timestamp: Date.now(),
      });

      return result;
    } catch (error) {
      logger.warn('Honeypot API failed, allowing swap with warning', error);
      // Se API falhar, permitir swap mas com warning
      return {
        safe: true,
        warnings: ['Could not verify token safety. Proceed with caution.'],
      };
    }
  }

  /**
   * Check com Honeypot.is API
   */
  private async checkHoneypot(tokenAddress: string, chainId: string): Promise<TokenValidationResult> {
    // Converter chainId para chain name
    const chainName = this.getChainName(chainId);

    const url = `${this.HONEYPOT_API}?address=${tokenAddress}&chainID=${chainName}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Honeypot API error: ${response.status}`);
    }

    const data = await response.json();

    logger.info('Honeypot API response summary', {
      token: tokenAddress,
      isHoneypot: data.honeypotResult?.isHoneypot,
      buyTax: data.simulationResult?.buyTax,
      sellTax: data.simulationResult?.sellTax,
    });

    // Analisar resultado
    const warnings: string[] = [];
    let safe = true;

    // Check 1: Honeypot
    if (data.honeypotResult?.isHoneypot) {
      safe = false;
      warnings.push('⛔ This token is a HONEYPOT! Cannot be sold after buying.');
    }

    // Check 2: Buy Tax
    const buyTax = data.simulationResult?.buyTax || 0;
    if (buyTax > this.MAX_ACCEPTABLE_TAX) {
      safe = false;
      warnings.push(`⚠️ High buy tax: ${truncateDecimals(buyTax, 1)}%`);
    } else if (buyTax > 5) {
      warnings.push(`⚠️ Buy tax: ${truncateDecimals(buyTax, 1)}%`);
    }

    // Check 3: Sell Tax
    const sellTax = data.simulationResult?.sellTax || 0;
    if (sellTax > this.MAX_ACCEPTABLE_TAX) {
      safe = false;
      warnings.push(`⚠️ High sell tax: ${truncateDecimals(sellTax, 1)}%`);
    } else if (sellTax > 5) {
      warnings.push(`⚠️ Sell tax: ${truncateDecimals(sellTax, 1)}%`);
    }

    // Check 4: Transfer Tax
    const transferTax = data.simulationResult?.transferTax || 0;
    if (transferTax > this.MAX_ACCEPTABLE_TAX) {
      warnings.push(`⚠️ High transfer tax: ${truncateDecimals(transferTax, 1)}%`);
    }

    return {
      safe,
      warnings,
      details: {
        isHoneypot: data.honeypotResult?.isHoneypot || false,
        buyTax,
        sellTax,
        transferTax,
        canBuy: !data.honeypotResult?.isHoneypot,
        canSell: !(data.honeypotResult?.isHoneypot || sellTax > 99),
      },
    };
  }

  /**
   * Check se é token nativo
   */
  private isNativeToken(address: string): boolean {
    return address.toLowerCase() === NATIVE_TOKEN_ADDRESS.toLowerCase();
  }

  /**
   * Check se é um token conhecido e seguro (Stables, Bluechips)
   */
  private isKnownSafeToken(address: string, chainId: string): boolean {
    const safeTokens: Record<string, string[]> = {
      '0x1': [
        '0xdAC17F958D2ee523a2206206994597C13D831ec7', // USDT
        '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC
        '0x6B175474E89094C44Da98b954EedeAC495271d0F', // DAI
        '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', // WBTC
      ],
      '0x38': [
        '0x55d398326f99059fF775485246999027B3197955', // USDT
        '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', // USDC
        '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56', // BUSD
        '0x1D2F0da169ceB9fC7B3144628dB156f3F6c60dBE', // XRP
        '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', // BTCB
        '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', // ETH
        '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', // WBNB
      ],
      '0x89': [
        '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', // USDT
        '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', // USDC
        '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063', // DAI
        '0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6', // WBTC
        '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619', // WETH
      ],
      '0xa4b1': [
        '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', // USDT
        '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // USDC
        '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', // DAI
        '0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f', // WBTC
        '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', // WETH
      ],
      '0xa': [
        '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', // USDT
        '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', // USDC
        '0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1', // DAI
        '0x68f180fcCe6836688e9084f035309E29Bf0A2095', // WBTC
        '0x4200000000000000000000000000000000000006', // WETH
      ],
      '0x2105': [
        '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2', // USDT
        '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // USDC
        '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', // DAI
        '0x4200000000000000000000000000000000000006', // WETH
      ],
      '0xa86a': [
        '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', // USDT
        '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', // USDC
        '0xd586E7F844cEa2F87f50152665BCbc2C279D8d70', // DAI
        '0x50b7545627a5162F82A992c33b87aDc75187B218', // WBTC
        '0x49D5c2BdFfac6CE2BFdB6640F4F80f226bc10bAB', // WETH
      ],
    };

    const chainSafes = safeTokens[chainId] || [];
    return chainSafes.some((safe) => safe.toLowerCase() === address.toLowerCase());
  }

  /**
   * Converter chainId para nome da chain (Honeypot.is format)
   */
  private getChainName(chainId: string): string {
    const chains: Record<string, string> = {
      '0x1': '1', // Ethereum
      '0x38': '56', // BSC
      '0x89': '137', // Polygon
      '0xa4b1': '42161', // Arbitrum
      '0xa': '10', // Optimism
      '0x2105': '8453', // Base
      '0xa86a': '43114', // Avalanche
    };

    return chains[chainId] || chainId;
  }

  /**
   * Get cached result
   */
  private cacheKey(tokenAddress: string, chainId: string): string {
    return `${chainId}:${tokenAddress.toLowerCase()}`;
  }

  private getCached(tokenAddress: string, chainId: string): TokenValidationResult | null {
    const key = this.cacheKey(tokenAddress, chainId);
    const cached = this.cache.get(key);
    if (!cached) return null;

    // Check se cache ainda é válido
    if (Date.now() - cached.timestamp > this.CACHE_TTL) {
      this.cache.delete(key);
      return null;
    }

    return cached.result;
  }

  /**
   * Create safe result
   */
  private createSafeResult(): TokenValidationResult {
    return {
      safe: true,
      warnings: [],
    };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// Export singleton
export const tokenValidator = new TokenValidator();
