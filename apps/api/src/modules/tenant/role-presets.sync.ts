import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { RoleRepository } from "../role/role.repository";

/**
 * Seeds role_presets on the very first start, then re-syncs every tenant's
 * copy of the default roles on each start (edits made on the Default Roles
 * page are already synced when saved; this catches anything missed).
 */
@Injectable()
export class RolePresetsSync implements OnApplicationBootstrap {
  private readonly logger = new Logger(RolePresetsSync.name);

  constructor(private readonly roleRepo: RoleRepository) {}

  async onApplicationBootstrap() {
    try {
      if (await this.roleRepo.seedPresetsIfEmpty()) {
        this.logger.log("Default roles seeded from code defaults");
      }
      const count = await this.roleRepo.syncPresetRoles();
      this.logger.log(`Default roles synced for ${count} tenant(s)`);
    } catch (err) {
      // Never block boot; the next start (or tenant creation) syncs again.
      this.logger.error("Default role sync failed", err as Error);
    }
  }
}
