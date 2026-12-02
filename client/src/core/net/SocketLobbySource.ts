// client/src/core/net/SocketLobbySource.ts — `LobbySource` OVER THE SITE-WIDE SOCKET (step 25).
//
// Today: the `session.open` and `games` frames on the one `Socket`, checked
// exactly as `HttpLobbySource` checks its two responses. Later: unchanged by
// step 26; step 27's resume may open a session differently, and if so it is
// this file and `core/session.ts` that learn it.
//
// **THE FIRST FRAME ON THE SOCKET IS `session.open`**, sent by `main.ts` at boot,
// and it binds the session to the connection on the server. Every later frame
// — the catalog, a config, a spin — is that session's without naming it.
import type {
  GamesListResponse,
  PlayerAvatarRequest,
  PlayerAvatarResponse,
  PlayerProfileResponse,
  PlayerDeleteRequest,
  PlayerDeleteResponse,
  PlayerNameRequest,
  PlayerNameResponse,
  SessionOpenRequest,
  SessionOpenResponse,
} from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { assertSchemaVersion } from '../http';
import type { LobbySource } from '../LobbySource';
import type { Socket } from './Socket';

export class SocketLobbySource implements LobbySource {
  readonly #socket: Socket;

  constructor(socket: Socket) {
    this.#socket = socket;
  }

  async openSession(playerId: string | null): Promise<SessionOpenResponse> {
    // STEP 29: the payload is the `SessionOpenRequest`.
    const ask: SessionOpenRequest = { playerId };
    const body = (await this.#socket.request('session.open', ask)) as SessionOpenResponse;
    assertSchemaVersion('session.open', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  async catalog(): Promise<GamesListResponse> {
    const body = (await this.#socket.request('games', {})) as GamesListResponse;
    assertSchemaVersion('games', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 31. The connection's session is the caller, as for every frame after `session.open`. */
  async setPlayerName(name: string): Promise<PlayerNameResponse> {
    const ask: PlayerNameRequest = { schemaVersion: SCHEMA_VERSION, name };
    const body = (await this.#socket.request('player.name', ask)) as PlayerNameResponse;
    assertSchemaVersion('player.name', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 53: the avatar, on the session bound to this connection. */
  async setPlayerAvatar(avatar: number): Promise<PlayerAvatarResponse> {
    const ask: PlayerAvatarRequest = { schemaVersion: SCHEMA_VERSION, avatar };
    const body = (await this.#socket.request('player.avatar', ask)) as PlayerAvatarResponse;
    assertSchemaVersion('player.avatar', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 53: the player as stored now. */
  async readPlayer(): Promise<PlayerProfileResponse> {
    const body = (await this.#socket.request('player', {})) as PlayerProfileResponse;
    assertSchemaVersion('player', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 47: DELETE ACCOUNT, on the session bound to this connection. */
  async deletePlayer(): Promise<PlayerDeleteResponse> {
    const ask: PlayerDeleteRequest = { schemaVersion: SCHEMA_VERSION };
    const body = (await this.#socket.request('player.delete', ask)) as PlayerDeleteResponse;
    assertSchemaVersion('player.delete', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }
}
