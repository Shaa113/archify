import { Blueprint } from './Blueprint.js';

export async function countBlueprintsForUser(userId) {
  return Blueprint.countDocuments({ userId });
}

export async function deleteUserBlueprints(userId) {
  return Blueprint.deleteMany({ userId });
}
