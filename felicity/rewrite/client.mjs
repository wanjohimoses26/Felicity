import net from 'node:net';

export function connectCore({ socket, token }) {
  const connection = net.createConnection(socket);
  connection.setEncoding('utf8');
  let pending = '';
  const waiting = new Map();
  let serial = 0;

  connection.on('data', (chunk) => {
    pending += chunk;
    let cut;
    while ((cut = pending.indexOf('\n')) >= 0) {
      const line = pending.slice(0, cut);
      pending = pending.slice(cut + 1);
      let message;
      try { message = JSON.parse(line); } catch { continue; }
      const resolve = waiting.get(message.id);
      if (resolve) { waiting.delete(message.id); resolve(message); }
    }
  });

  function request(type, body = {}) {
    const id = `request-${++serial}`;
    return new Promise((resolve, reject) => {
      waiting.set(id, resolve);
      connection.write(JSON.stringify({ protocol: 1, id, type, ...body }) + '\n', (error) => {
        if (error) { waiting.delete(id); reject(error); }
      });
    });
  }

  return {
    connection,
    hello: () => request('hello', { token }),
    health: () => request('health'),
    startConversation: () => request('conversation.start'),
    close: () => connection.end(),
  };
}
