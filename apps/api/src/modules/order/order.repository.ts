import { Inject, Injectable } from "@nestjs/common";
import type { Db, DbOrTx } from "@dio-sys-be/db";
import {
  customers,
  menus,
  orderItems,
  orders,
  tables,
} from "@dio-sys-be/db/schema";
import { and, count, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";
import type { OrderItemInput, OrderStatus, OrderType } from "./order.schema";
import { outletRates } from "../../common/utils/outlet-rates";

function orderTypeCondition(orderType?: OrderType) {
  if (orderType === "DINE_IN") return isNotNull(orders.tableId);
  if (orderType === "DINE_OUT") return isNull(orders.tableId);
  return undefined;
}

type OrderRow = typeof orders.$inferSelect;
type OrderItemRow = {
  id: string;
  orderId: string;
  menuId: string;
  menuName: string;
  quantity: number;
  price: number;
  note: string | null;
};

@Injectable()
export class OrderRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  private async attachItems(
    orderList: OrderRow[],
  ): Promise<(OrderRow & { items: OrderItemRow[] })[]> {
    if (orderList.length === 0) return [];
    const orderIds = orderList.map((o) => o.id);
    const allItems = await this.db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        menuId: orderItems.menuId,
        menuName: menus.name,
        quantity: orderItems.quantity,
        price: orderItems.price,
        note: orderItems.note,
      })
      .from(orderItems)
      .innerJoin(menus, eq(orderItems.menuId, menus.id))
      .where(inArray(orderItems.orderId, orderIds));

    return orderList.map((order) => ({
      ...order,
      items: allItems.filter((item) => item.orderId === order.id),
    }));
  }

  async findOrderItemsByOrderId(orderId: string) {
    const items = await this.db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        menuId: orderItems.menuId,
        menuName: menus.name,
        quantity: orderItems.quantity,
        price: orderItems.price,
        note: orderItems.note,
      })
      .from(orderItems)
      .innerJoin(menus, eq(orderItems.menuId, menus.id))
      .where(eq(orderItems.orderId, orderId));

    return items;
  }

  async findAllOrders() {
    const orderList = await this.db
      .select({
        id: orders.id,
        tenantId: orders.tenantId,
        tableId: orders.tableId,
        customerId: orders.customerId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        taxBps: orders.taxBps,
        serviceBps: orders.serviceBps,
        paymentMethod: orders.paymentMethod,
        sessionId: orders.sessionId,
        submittedAt: orders.submittedAt,
        createdAt: orders.createdAt,
        customerName: customers.name,
        tableName: tables.name,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .leftJoin(tables, eq(orders.tableId, tables.id))
      .orderBy(desc(orders.createdAt));
    return this.attachItems(orderList as any);
  }

  async findOrdersByTenantId(
    tenantId: string,
    filters?: { status?: OrderStatus; tableId?: string; orderType?: OrderType },
  ) {
    const conditions = [eq(orders.tenantId, tenantId)];

    if (filters?.status) {
      conditions.push(eq(orders.status, filters.status));
    }
    if (filters?.tableId) {
      conditions.push(eq(orders.tableId, filters.tableId));
    }
    const typeCondition = orderTypeCondition(filters?.orderType);
    if (typeCondition) {
      conditions.push(typeCondition);
    }

    const orderList = await this.db
      .select({
        id: orders.id,
        tenantId: orders.tenantId,
        tableId: orders.tableId,
        customerId: orders.customerId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        taxBps: orders.taxBps,
        serviceBps: orders.serviceBps,
        paymentMethod: orders.paymentMethod,
        sessionId: orders.sessionId,
        submittedAt: orders.submittedAt,
        createdAt: orders.createdAt,
        customerName: customers.name,
        tableName: tables.name,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .leftJoin(tables, eq(orders.tableId, tables.id))
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt));
    return this.attachItems(orderList as any);
  }

  async findOrdersPaginated(filters: {
    tenantId?: string;
    status?: OrderStatus;
    tableId?: string;
    orderType?: OrderType;
    page: number;
    limit: number;
  }) {
    const conditions = [];

    if (filters.tenantId) {
      conditions.push(eq(orders.tenantId, filters.tenantId));
    }
    if (filters.status) {
      conditions.push(eq(orders.status, filters.status));
    }
    if (filters.tableId) {
      conditions.push(eq(orders.tableId, filters.tableId));
    }
    const typeCondition = orderTypeCondition(filters.orderType);
    if (typeCondition) {
      conditions.push(typeCondition);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (filters.page - 1) * filters.limit;

    const baseQuery = this.db
      .select({
        id: orders.id,
        tenantId: orders.tenantId,
        tableId: orders.tableId,
        customerId: orders.customerId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        taxBps: orders.taxBps,
        serviceBps: orders.serviceBps,
        paymentMethod: orders.paymentMethod,
        sessionId: orders.sessionId,
        submittedAt: orders.submittedAt,
        createdAt: orders.createdAt,
        customerName: customers.name,
        tableName: tables.name,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .leftJoin(tables, eq(orders.tableId, tables.id));

    const [orderList, [totalRow]] = await Promise.all([
      (whereClause ? baseQuery.where(whereClause) : baseQuery)
        .orderBy(desc(orders.createdAt))
        .limit(filters.limit)
        .offset(offset),
      whereClause
        ? this.db.select({ total: count() }).from(orders).where(whereClause)
        : this.db.select({ total: count() }).from(orders),
    ]);

    const total = Number(totalRow?.total ?? 0);
    const totalPages = Math.ceil(total / filters.limit) || 1;
    const items = await this.attachItems(orderList as any);

    return {
      items,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
      },
    };
  }

  async findOrderById(id: string) {
    const order = await this.db
      .select({
        id: orders.id,
        tenantId: orders.tenantId,
        tableId: orders.tableId,
        customerId: orders.customerId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        taxBps: orders.taxBps,
        serviceBps: orders.serviceBps,
        paymentMethod: orders.paymentMethod,
        sessionId: orders.sessionId,
        submittedAt: orders.submittedAt,
        createdAt: orders.createdAt,
        customerName: customers.name,
        customerPhone: customers.phone,
        tableName: tables.name,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .leftJoin(tables, eq(orders.tableId, tables.id))
      .where(eq(orders.id, id))
      .limit(1);

    if (!order[0]) return null;

    const items = await this.db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        menuId: orderItems.menuId,
        menuName: menus.name,
        quantity: orderItems.quantity,
        price: orderItems.price,
        note: orderItems.note,
      })
      .from(orderItems)
      .innerJoin(menus, eq(orderItems.menuId, menus.id))
      .where(eq(orderItems.orderId, id));

    return { ...order[0], items };
  }

  async findOrdersByTableId(tableId: string) {
    return await this.db
      .select()
      .from(orders)
      .where(eq(orders.tableId, tableId));
  }

  async findActiveOrdersByTableId(tableId: string) {
    const activeStatuses: OrderStatus[] = ["NEW", "PROCESSING"];
    return await this.db
      .select()
      .from(orders)
      .where(
        and(eq(orders.tableId, tableId), inArray(orders.status, activeStatuses)),
      );
  }

  async createOrderWithItems(
    orderData: {
      tenantId: string;
      tableId: string | null;
      customerId?: string | null;
      totalPrice: number;
      status?: OrderStatus;
      paymentMethod?: string | null;
      sessionId?: string | null;
    },
    items: (OrderItemInput & { price: number })[],
    tx: DbOrTx,
  ) {
    const [order] = await tx
      .insert(orders)
      .values({
        tenantId: orderData.tenantId,
        tableId: orderData.tableId,
        customerId: orderData.customerId ?? null,
        totalPrice: orderData.totalPrice,
        status: orderData.status ?? "NEW",
        paymentMethod: orderData.paymentMethod ?? null,
        sessionId: orderData.sessionId ?? null,
        ...outletRates(orderData.tenantId),
      })
      .returning();

    if (!order) throw new Error("Failed to create order");

    let createdItems: OrderItemRow[] = [];

    if (items.length > 0) {
      const itemRows = items.map((item) => ({
        orderId: order.id,
        menuId: item.menuId,
        quantity: item.quantity,
        price: item.price,
        note: item.note || null,
      }));
      await tx.insert(orderItems).values(itemRows);

      createdItems = await tx
        .select({
          id: orderItems.id,
          orderId: orderItems.orderId,
          menuId: orderItems.menuId,
          menuName: menus.name,
          quantity: orderItems.quantity,
          price: orderItems.price,
        note: orderItems.note,
        })
        .from(orderItems)
        .innerJoin(menus, eq(orderItems.menuId, menus.id))
        .where(eq(orderItems.orderId, order.id));
    }

    return { ...order, items: createdItems };
  }

  async updateOrderStatus(id: string, status: OrderStatus) {
    const result = await this.db
      .update(orders)
      .set({ status })
      .where(eq(orders.id, id))
      .returning();
    return result[0] || null;
  }

  async deleteOrder(id: string) {
    const result = await this.db
      .delete(orders)
      .where(eq(orders.id, id))
      .returning();
    return result[0] || null;
  }
}
