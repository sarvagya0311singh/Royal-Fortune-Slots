// client/src/core/net/HttpLobbySource.ts — `LobbySource` OVER HTTP (step 25).
//
// Today: `POST /session/open` and `GET /games`, exactly as `core/session.ts` and
// `lobby/catalog.ts` sent them until this step. Later: unchanged; it is the
// column the socket is compared against, and the `curl`-reproducible path §7.1
// values.
//
// **IT ABSORBED TWO REQUESTS RATHER than gaining neighbours**, the move step 15
// made with `game/slotConfig.ts`. A route reachable without going through the
// seam is a route that does not change when the transport does — which is how
// a one-file swap quietly became three (debt 17). `lobby/catalog.ts` was
// deleted; `core/session.ts` kept its once-per-page counter and now asks
// through whichever `LobbySource` it is handed.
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

import { assertSchemaVersion, requestJson } from '../http';
import type { LobbySource } from '../LobbySource';

export class HttpLobbySource implements LobbySource {
  /**
   * STEP 31: the session this source opened, for the one later call that needs
   * it (the name). Over HTTP a session is a header on every call; the socket's
   * is the connection's, so `SocketLobbySource` keeps nothing.
   */
  #sessionId: string | null = null;

  /**
   * POST, not GET, because it CREATES something — a session and a wallet. A GET
   * that has side effects is the kind of thing a browser prefetcher or a retry
   * turns into two wallets. (Carried from `core/session.ts`.)
   */
  async openSession(playerId: string | null): Promise<SessionOpenResponse> {
    // STEP 29: the `SessionOpenRequest` as a JSON body. Carrying a body (and so
    // `Content-Type: application/json`) makes this a preflighted request; the
    // platform's OPTIONS branch and its allowed headers already cover it.
    const ask: SessionOpenRequest = { playerId };
    const body = await requestJson<SessionOpenResponse>('/session/open', 'POST', undefined, ask);
    assertSchemaVersion('/session/open', body.schemaVersion, SCHEMA_VERSION);
    this.#sessionId = body.sessionId;
    return body;
  }

  /** The games the platform is offering, in the server's order. No session header: the catalog is public. */
  async catalog(): Promise<GamesListResponse> {
    const body = await requestJson<GamesListResponse>('/games');
    assertSchemaVersion('/games', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 31. Needs the session this source opened; before one exists there is no player to name. */
  async setPlayerName(name: string): Promise<PlayerNameResponse> {
    if (this.#sessionId === null) throw new Error('setPlayerName: no session has been opened on this page yet.');
    const ask: PlayerNameRequest = { schemaVersion: SCHEMA_VERSION, name };
    const body = await requestJson<PlayerNameResponse>('/player/name', 'POST', { 'x-session-id': this.#sessionId }, ask);
    assertSchemaVersion('/player/name', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 53: the avatar, on the session this page opened — `setPlayerName`'s shape. */
  async setPlayerAvatar(avatar: number): Promise<PlayerAvatarResponse> {
    if (this.#sessionId === null) throw new Error('setPlayerAvatar: no session has been opened on this page yet.');
    const ask: PlayerAvatarRequest = { schemaVersion: SCHEMA_VERSION, avatar };
    const body = await requestJson<PlayerAvatarResponse>('/player/avatar', 'POST', { 'x-session-id': this.#sessionId }, ask);
    assertSchemaVersion('/player/avatar', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 53: the player as stored now. */
  async readPlayer(): Promise<PlayerProfileResponse> {
    if (this.#sessionId === null) throw new Error('readPlayer: no session has been opened on this page yet.');
    const body = await requestJson<PlayerProfileResponse>('/player', 'GET', { 'x-session-id': this.#sessionId });
    assertSchemaVersion('/player', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }

  /** STEP 47: DELETE ACCOUNT, on the session this page opened. */
  async deletePlayer(): Promise<PlayerDeleteResponse> {
    if (this.#sessionId === null) throw new Error('deletePlayer: no session has been opened on this page yet.');
    const ask: PlayerDeleteRequest = { schemaVersion: SCHEMA_VERSION };
    const body = await requestJson<PlayerDeleteResponse>('/player/delete', 'POST', { 'x-session-id': this.#sessionId }, ask);
    assertSchemaVersion('/player/delete', body.schemaVersion, SCHEMA_VERSION);
    return body;
  }
}
