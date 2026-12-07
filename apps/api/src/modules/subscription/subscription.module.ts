import { Global, Module } from "@nestjs/common";
import {
  PublicPlansController,
  SubscriptionAdminController,
  SubscriptionController,
} from "./subscription.controller";
import { SubscriptionRepository } from "./subscription.repository";
import { SubscriptionService } from "./subscription.service";

// Global: services across the app check features/limits, and SubscriptionGuard
// is an APP_GUARD.
@Global()
@Module({
  controllers: [PublicPlansController, SubscriptionController, SubscriptionAdminController],
  providers: [SubscriptionRepository, SubscriptionService],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
