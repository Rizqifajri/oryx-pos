import { Module } from "@nestjs/common";
import { AuthRepository } from "../modules/auth/auth.repository";
import { CategoryRepository } from "../modules/category/category.repository";
import { CustomerRepository } from "../modules/customer/customer.repository";
import { MenuRepository } from "../modules/menu/menu.repository";
import { OrderRepository } from "../modules/order/order.repository";
import { PaymentRepository } from "../modules/payment/payment.repository";
import { PermissionRepository } from "../modules/permission/permission.repository";
import { RoleRepository } from "../modules/role/role.repository";
import { TableRepository } from "../modules/table/table.repository";
import { TableSessionRepository } from "../modules/table-session/table-session.repository";
import { TenantRepository } from "../modules/tenant/tenant.repository";
import { TransactionRepository } from "../modules/transaction/transaction.repository";
import { UserRepository } from "../modules/user/user.repository";
import { FeedbackRepository } from "../modules/feedback/feedback.repository";
import { AttendanceRepository } from "../modules/attendance/attendance.repository";

const repositories = [
  AuthRepository,
  CategoryRepository,
  CustomerRepository,
  MenuRepository,
  OrderRepository,
  PaymentRepository,
  PermissionRepository,
  RoleRepository,
  TableRepository,
  TableSessionRepository,
  TenantRepository,
  TransactionRepository,
  UserRepository,
  FeedbackRepository,
  AttendanceRepository,
];

/**
 * Every repository in one module, which each feature module imports.
 *
 * Services read across feature boundaries in both directions — OrderService uses
 * the table/tenant/category/customer/menu repositories while TableService uses
 * the order repository — so wiring repositories into their own feature modules
 * would make TableModule and OrderModule import each other and force
 * `forwardRef()` on both. Repositories only depend on the Drizzle connection and
 * never on each other, so collecting them here keeps the module graph acyclic.
 */
@Module({
  providers: repositories,
  exports: repositories,
})
export class RepositoriesModule {}
