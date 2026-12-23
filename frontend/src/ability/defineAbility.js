import { createMongoAbility } from '@casl/ability';

export function createEmptyAbility() {
  return createMongoAbility([]);
}

/**
 * Hydrates a CASL MongoAbility from rules returned by the backend (/api/auth/me, /api/auth/login, /api/auth/permissions).
 * No default roles or permissions are hardcoded here.
 */
export function createAbilityFromRules(rules = []) {
  return createMongoAbility(Array.isArray(rules) ? rules : []);
}
