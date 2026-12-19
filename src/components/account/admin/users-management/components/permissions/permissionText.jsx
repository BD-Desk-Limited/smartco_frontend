// words shared by the Permissions page, its review and its activity log

export const formatDay = (date) =>
  date
    ? new Date(date).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

export const formatTime = (date) =>
  date
    ? new Date(date).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

// one log line: "{by} {what}"
export const actionText = (item) => {
  const who = item.user?.fullName || 'someone';
  switch (item.action) {
    case 'granted':
      return `gave ${who} "${item.label}"`;
    case 'revoked':
      return `took "${item.label}" from ${who}`;
    case 'canGrant':
      return `let ${who} give "${item.label}" to others`;
    case 'cannotGrant':
      return `stopped ${who} giving "${item.label}" to others`;
    case 'kept':
      return `kept ${who}'s "${item.label}"`;
    case 'signInReset':
      return `reset ${who}'s ${item.accessName === 'pin' ? 'till PIN' : 'password'}`;
    case 'roleChanged': {
      const role = { seller: 'staff', manager: 'manager', admin: 'admin' };
      const signers = (item.signedBy || [])
        .map((s) => s.fullName)
        .join(' and ');
      return `changed ${who}'s role from ${role[item.fromRole] || item.fromRole} to ${
        role[item.toRole] || item.toRole
      }${signers ? ` (signed by ${signers})` : ''}`;
    }
    default:
      return `changed ${who}'s "${item.label}"`;
  }
};

export const VIA = {
  create: 'when adding the user',
  edit: "on the user's page",
  overview: 'on the Permissions page',
  review: 'in a review',
  undo: 'in an undo',
  role_change: 'with a role change',
};
