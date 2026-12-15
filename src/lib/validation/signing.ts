import { z } from 'zod';
import { evmAddressSchema } from '@/lib/validation/form-inputs';
import { isValidHexData } from '@vaultro/domain/rules';

const bigintLikeSchema = z.union([
  z.bigint(),
  z.number().int().nonnegative(),
  z.string().trim().regex(/^\d+$/),
]);

const signMessagePayloadSchema = z.object({
  kind: z.literal('signMessage'),
  address: evmAddressSchema,
  message: z.string().min(1),
});

export function resolveTypedDataPrimaryType(types: Record<string, unknown>, requested?: string): string {
  const candidates = Object.keys(types).filter((name) => name !== 'EIP712Domain');
  const referenced = new Set<string>();
  for (const [owner, definition] of Object.entries(types)) {
    if (owner === 'EIP712Domain' || !Array.isArray(definition)) continue;
    for (const field of definition) {
      if (typeof field !== 'object' || field === null || !('type' in field)) continue;
      const type = (field as { type?: unknown }).type;
      if (typeof type !== 'string') continue;
      const referencedType = type.replace(/\[[^\]]*\]/g, '');
      if (candidates.includes(referencedType)) referenced.add(referencedType);
    }
  }

  const roots = candidates.filter((candidate) => !referenced.has(candidate));
  if (requested) {
    if (!roots.includes(requested)) throw new Error('invalid_typed_data_primary_type');
    return requested;
  }
  if (roots.length !== 1) throw new Error('ambiguous_typed_data_primary_type');
  return roots[0]!;
}

const signTypedDataPayloadSchema = z.object({
  kind: z.literal('signTypedData'),
  address: evmAddressSchema,
  typedData: z.object({
    domain: z.record(z.string(), z.unknown()).optional(),
    types: z.record(z.string(), z.unknown()),
    primaryType: z.string().optional(),
    message: z.record(z.string(), z.unknown()).optional(),
  }),
}).superRefine(({ typedData }, ctx) => {
  try {
    resolveTypedDataPrimaryType(typedData.types, typedData.primaryType);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : 'invalid_typed_data_primary_type',
      path: ['typedData', 'primaryType'],
    });
  }
}).transform((payload) => ({
  ...payload,
  typedData: {
    ...payload.typedData,
    primaryType: resolveTypedDataPrimaryType(payload.typedData.types, payload.typedData.primaryType),
  },
}));

const signTransactionPayloadSchema = z
  .object({
    kind: z.literal('signTransaction'),
    address: evmAddressSchema,
    tx: z.record(z.string(), z.unknown()),
  })
  .superRefine(({ tx }, ctx) => {
    const to = tx.to;
    if (typeof to === 'string' && !evmAddressSchema.safeParse(to).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'invalid_transaction_to',
      });
    }

    const data = tx.data;
    if (typeof data === 'string' && !isValidHexData(data)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'invalid_transaction_data',
      });
    }

    const numericKeys = ['value', 'gas', 'maxFeePerGas', 'maxPriorityFeePerGas', 'nonce'];
    for (const key of numericKeys) {
      const value = tx[key];
      if (value !== undefined && !bigintLikeSchema.safeParse(value).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `invalid_transaction_${key}`,
        });
      }
    }
  });

export const signingRequestSchema = z.discriminatedUnion('kind', [
  signMessagePayloadSchema,
  signTypedDataPayloadSchema,
  signTransactionPayloadSchema,
]);

export type SignMessageRequest = z.infer<typeof signMessagePayloadSchema>;
export type SignTypedDataRequest = z.infer<typeof signTypedDataPayloadSchema>;
export type SignTransactionRequest = z.infer<typeof signTransactionPayloadSchema>;
export type SigningRequest = z.infer<typeof signingRequestSchema>;

