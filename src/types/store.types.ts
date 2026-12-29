import { z } from "zod";

export {
  type Store,
  stores as storeListSchema,
} from "@/features/workspace/management";

const number = z.number().finite();

export const storeOverviewSchema = z.object({

  success: z.literal(true),

  data: z.object({

    companyId: z.number().int().positive(),

    uom: z.string().nullish(),

    summary: z.object({

      totalStores: number,

      activeStores: number,

      totalEmployees: number,
    }),

    stores: z.array(
      z.object({

        branchId: z.number().int().positive(),

        storeName: z.string(),

        storeCode: z.string(),

        status: z.string(),

        stockItems: number,

        purchase: number.nullable(),

        sales: number,

        stockIn: number,

        stockOut: number,

      })
    ),

    pagination: z.object({

      total: number,

      page: number,

      limit: number,

      totalPages: number,

    }),
  }),
});