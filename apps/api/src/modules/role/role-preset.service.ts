import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { GLOBAL_ONLY_PERMISSIONS } from "../../common/constants/permissions";
import { AppError } from "../../common/errors/app-error";
import { DRIZZLE } from "../../database/database.module";
import { PermissionRepository } from "../permission/permission.repository";
import { RoleRepository } from "./role.repository";
import type { CreateRolePresetInput, UpdateRolePresetInput } from "./role-preset.schema";

/**
 * GLOBAL admins manage the default roles; every change is pushed to each
 * tenant's copy in the same transaction (RoleRepository.syncPresetRoles).
 */
@Injectable()
export class RolePresetService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly roleRepo: RoleRepository,
    private readonly permissionRepo: PermissionRepository,
  ) {}

  list() {
    return this.roleRepo.findPresets();
  }

  private async findOrThrow(key: string) {
    const preset = (await this.roleRepo.findPresets()).find((p) => p.key === key);
    if (!preset) throw new AppError("Default role not found", 404);
    return preset;
  }

  /** Tenant roles can never carry global-only permissions, and branch:* only makes sense on main tenants. */
  private async validatePermissions(ids: string[], appliesTo: "main" | "branch" | "all") {
    const unique = [...new Set(ids)];
    const perms = unique.length ? await this.permissionRepo.findPermissionsByIds(unique) : [];
    if (perms.length !== unique.length) {
      throw new AppError("One or more permissions not found", 404);
    }
    const globalOnly = perms.find((p) => GLOBAL_ONLY_PERMISSIONS.has(p.name));
    if (globalOnly) {
      throw new AppError(`"${globalOnly.name}" is a super-admin permission and can't go on a tenant role`, 400);
    }
    const branchPerm = perms.find((p) => p.name.startsWith("branch:"));
    if (branchPerm && appliesTo !== "main") {
      throw new AppError(`"${branchPerm.name}" only applies to main tenants; set "Applies to" to Main`, 400);
    }
    return unique;
  }

  async create(input: CreateRolePresetInput) {
    if ((await this.roleRepo.findPresets()).some((p) => p.key === input.key)) {
      throw new AppError("A default role with this key already exists", 409);
    }
    const permissionIds = await this.validatePermissions(input.permissionIds, input.appliesTo);
    await this.db.transaction(async (tx) => {
      await this.roleRepo.savePreset(
        input.key,
        {
          name: input.name,
          description: input.description ?? null,
          appliesTo: input.appliesTo,
          sortOrder: input.sortOrder ?? 100,
        },
        permissionIds,
        tx,
      );
      await this.roleRepo.syncPresetRoles(undefined, tx);
    });
    return this.findOrThrow(input.key);
  }

  async update(key: string, input: UpdateRolePresetInput) {
    const current = await this.findOrThrow(key);
    const appliesTo = input.appliesTo ?? current.appliesTo;
    const permissionIds = await this.validatePermissions(
      input.permissionIds ?? current.permissions.map((p) => p.id),
      appliesTo,
    );
    await this.db.transaction(async (tx) => {
      await this.roleRepo.savePreset(
        key,
        {
          name: input.name ?? current.name,
          description: input.description !== undefined ? input.description : current.description,
          appliesTo,
          sortOrder: input.sortOrder ?? current.sortOrder,
        },
        permissionIds,
        tx,
      );
      await this.roleRepo.syncPresetRoles(undefined, tx);
    });
    return this.findOrThrow(key);
  }

  /** Tenant copies nobody holds are removed; held ones stay as ordinary custom roles. */
  async remove(key: string) {
    await this.findOrThrow(key);
    await this.db.transaction(async (tx) => {
      await this.roleRepo.deletePreset(key, tx);
      await this.roleRepo.syncPresetRoles(undefined, tx);
    });
  }
}
