// Published examples in https://docs.termix.site/cli/commands/actions/
// Keep this single-host adapter tied to the documented schema of each action.
const schemas = new Map([
  ['service-manager.restart', { verb: 'Restart service', target: /^[A-Za-z0-9][A-Za-z0-9_.@:-]{0,245}\.service$/ }],
  ['docker.restart-container', { verb: 'Restart container', target: /^[0-9a-f]{64}$/ }],
  ['docker.remove-container', { verb: 'Remove container', target: /^[0-9a-f]{64}$/ }],
  ['kubernetes.scale-workload', { verb: 'Scale workload', target: /^deployments\/[a-z0-9][a-z0-9.-]*\/[a-z0-9][a-z0-9.-]*$/ }],
]);

export function pluginPlan(hostId, request) {
  const { id, target, dryRun = false, confirmDestructive = false, replicas } = request;
  const schema = schemas.get(id);
  if (!schema || typeof target !== 'string' || !schema.target.test(target)) {
    throw new Error('Choose a supported plugin action and an exact resource identifier.');
  }
  const scale = id === 'kubernetes.scale-workload';
  const fields = ['id', 'target', 'dryRun', 'confirmDestructive', ...(scale ? ['replicas'] : [])];
  if (Object.keys(request).some(key => !fields.includes(key))) throw new Error('Unexpected plugin request field.');
  if (typeof dryRun !== 'boolean' || typeof confirmDestructive !== 'boolean' || (dryRun && confirmDestructive)) {
    throw new Error('Use boolean flags. A dry run cannot confirm a mutation.');
  }
  if (scale && (!Number.isSafeInteger(replicas) || replicas < 0)) throw new Error('Use a nonnegative replica count.');
  if (id === 'docker.remove-container' && !dryRun && !confirmDestructive) {
    throw new Error('Removing a container requires explicit destructive confirmation.');
  }
  const args = ['ops', 'run', id, '--host', String(hostId), '--target', target];
  if (scale) args.push('--input', 'replicas=' + replicas);
  if (dryRun) args.push('--dry-run');
  if (confirmDestructive) args.push('--yes');
  const effect = schema.verb + ' ' + target + (scale ? ' to ' + replicas + ' replicas' : '');
  return { args, purpose: dryRun ? 'Preview: ' + effect : effect, routine: dryRun };
}
