import { Module } from "@nestjs/common";
import { RepositoriesModule } from "../../database/repositories.module";
import { RolePresetController } from "./role-preset.controller";
import { RolePresetService } from "./role-preset.service";
import { RoleController } from "./role.controller";
import { RoleService } from "./role.service";

@Module({
  imports: [RepositoriesModule],
  controllers: [RoleController, RolePresetController],
  providers: [RoleService, RolePresetService],
})
export class RoleModule {}
