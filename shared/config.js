/* Netspecs Game Night settings.
   Backup relay (TURN) from Metered. Phones connect directly when they can;
   these servers are only used when a direct connection is blocked
   (for example two phones on the same WiFi behind a strict router).
   To change accounts, replace the username and credential below. */
window.GAMES_TURN = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: 'turn:global.relay.metered.ca:80',                username: 'c99139233e652dc9cf4e0fe4', credential: 'wqqDrlXv8nMPOcpv' },
  { urls: 'turn:global.relay.metered.ca:80?transport=tcp',  username: 'c99139233e652dc9cf4e0fe4', credential: 'wqqDrlXv8nMPOcpv' },
  { urls: 'turn:global.relay.metered.ca:443',               username: 'c99139233e652dc9cf4e0fe4', credential: 'wqqDrlXv8nMPOcpv' },
  { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'c99139233e652dc9cf4e0fe4', credential: 'wqqDrlXv8nMPOcpv' }
];
/* Optional: a Metered credentials URL instead of (or as well as) the list above. */
window.GAMES_TURN_URL = '';
