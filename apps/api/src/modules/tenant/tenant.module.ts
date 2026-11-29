import { Module } from "@nestjs/common";
import { RepositoriesModule } from "../../database/repositories.module";
import { BranchService } from "./branch.service";
import { RolePresetsSync } from "./role-presets.sync";
import { TenantController } from "./tenant.controller";
import { TenantService } from "./tenant.service";

@Module({
  imports: [RepositoriesModule],
  controllers: [TenantController],
  providers: [TenantService, BranchService, RolePresetsSync],
})
export class TenantModule {}
