// Guard request -> one invocation of the Docker CLI on the already verified host.
const controls = new Map([
  ['start', 'Start'], ['stop', 'Stop'], ['restart', 'Restart'],
  ['pause', 'Pause'], ['unpause', 'Resume'],
]);

export function containerPlan(hostId, request) {
  if (!Number.isSafeInteger(hostId) || hostId < 1) throw new Error('Expected a positive numeric host ID.');
  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    throw new Error('Expected a container request object.');
  }
  const { op: operation, containerId, tail } = request;
  if (operation !== 'ps' && operation !== 'logs' && !controls.has(operation)) {
    throw new Error('Unknown container operation.');
  }
  const fields = ['op'];
  if (operation !== 'ps') fields.push('containerId');
  if (operation === 'logs') fields.push('tail');
  if (Object.keys(request).some(key => !fields.includes(key))) throw new Error('Unexpected container request field.');

  const args = ['docker', operation, String(hostId)];
  if (operation === 'ps') return { args, purpose: 'List containers on the selected host.', routine: true };
  if (typeof containerId !== 'string' || !/^[0-9a-f]{64}$/.test(containerId)) {
    throw new Error('Use the full lowercase container ID from this host’s JSON inventory.');
  }
  args.push(containerId);
  if (operation === 'logs') {
    const lines = tail === undefined ? 50 : tail;
    if (!Number.isSafeInteger(lines) || lines < 1) throw new Error('Expected a positive integer for tail.');
    args.push('--tail', String(lines));
    return { args, purpose: `Read the last ${lines} log lines from container ${containerId}.`, routine: false };
  }
  return { args, purpose: `${controls.get(operation)} container ${containerId}.`, routine: false };
}
