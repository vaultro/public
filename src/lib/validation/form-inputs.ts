import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { isAddress } from 'viem';
import { z } from 'zod';

export const EVM_ADDRESS_INVALID = 'invalid_evm_address';
export const PRIVATE_KEY_INVALID = 'invalid_private_key_format';
export const MNEMONIC_LENGTH_INVALID = 'invalid_mnemonic_length';
export const MNEMONIC_INVALID = 'invalid_mnemonic';
export const SLIPPAGE_INVALID = 'invalid_slippage';
export const POSITIVE_AMOUNT_INVALID = 'invalid_positive_amount';
export const PASSWORD_TOO_SHORT = 'invalid_password_too_short';
export const REQUIRED_TEXT_INVALID = 'required_text_invalid';
export const EVM_TX_HASH_INVALID = 'invalid_evm_tx_hash';
export const DECIMAL_INPUT_DRAFT_INVALID = 'invalid_decimal_input_draft';
export const HEX_DATA_INVALID = 'invalid_hex_data';

const PRIVATE_KEY_BODY_REGEX = /^[0-9a-fA-F]{64}$/;

export const evmAddressSchema = z
  .string()
  .trim()
  .refine((value) => isAddress(value), EVM_ADDRESS_INVALID);

export const evmTxHashSchema = z
  .string()
  .trim()
  .refine((value) => /^0x[a-fA-F0-9]{64}$/.test(value), EVM_TX_HASH_INVALID);

export const hexDataSchema = z
  .string()
  .trim()
  .refine((value) => /^0x[0-9a-fA-F]*$/.test(value) && value.length % 2 === 0, HEX_DATA_INVALID);

export const privateKeySchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^0x/i, ''))
  .refine((value) => PRIVATE_KEY_BODY_REGEX.test(value), PRIVATE_KEY_INVALID)
  .transform((value) => `0x${value}`);

export const mnemonicSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\s+/g, ' '))
  .refine((value) => {
    const words = value.split(' ').filter(Boolean).length;
    return words === 12 || words === 24;
  }, MNEMONIC_LENGTH_INVALID)
  .refine((value) => validateMnemonic(value, wordlist), MNEMONIC_INVALID);

export const slippagePercentSchema = z.coerce.number().gt(0, SLIPPAGE_INVALID).max(50, SLIPPAGE_INVALID);

/**
 * Accepts draft decimal strings for typing flows (e.g. "","1","1.","1.23").
 * This schema is intentionally permissive for UX while still blocking non-numeric chars.
 */
export const decimalInputDraftSchema = z.string().refine((value) => /^\d*\.?\d*$/.test(value), DECIMAL_INPUT_DRAFT_INVALID);

export const positiveAmountSchema = z
  .string()
  .trim()
  .refine((value) => value.length > 0 && Number.isFinite(Number(value)) && Number(value) > 0, POSITIVE_AMOUNT_INVALID);

export const walletPasswordSchema = z.string().min(8, PASSWORD_TOO_SHORT);

export const requiredTextSchema = z
  .string()
  .trim()
  .refine((value) => value.length > 0, REQUIRED_TEXT_INVALID);
