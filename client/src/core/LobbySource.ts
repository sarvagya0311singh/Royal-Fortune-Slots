// client/src/core/LobbySource.ts — THE LOBBY'S SEAM (step 25; closes debt 17).
//
// Today: the interface the site's two non-slot questions are asked through —
// open the session, list the games — with two implementations on day one,
// `HttpLobbySource` and `SocketLobbySource`, mounted by one line in `main.ts`.
// Later: unchanged when a transport changes. That is the claim, and it is the
// same claim `SpinSource` makes for slot traffic.
//
// **WHY IT EXISTS.** §7.1 says the socket swap "touches exactly one file", and
// until step 25 that was true for slot traffic only: `core/session.ts` and
// `lobby/catalog.ts` called HTTP directly (debt 17). Row 25 puts lobby traffic
// on the socket too, so either the swap touched three files or the lobby got a
// seam of its own. §7.1's sentence becomes: **one file per seam, two seams, and
// nothing above either one changes when the transport does.**
//
// **NOT A MECHANISM BUILT ON A GUESS.** CLAUDE.md's test for an interface is two
// real implementations to compare. Both exist the day this file does, and both
// are mounted — `?transport=http` and `?transport=socket` — which is how the
// claim is measured rather than asserted.
//
// **WHY IN `core/` AND NOT `lobby/`.** The session is the SITE's — both screens
// use it, which is why `session.ts` was always kernel — and `main.ts` mounts
// this interface before either screen exists. The catalog question is still
// lobby-only (the game screen never asks it); what moved to the kernel is the
// transport it rides, which the socket shares with every slot question.
import type { GamesListResponse, PlayerAvatarResponse, PlayerDeleteResponse, PlayerNameResponse, PlayerProfileResponse, SessionOpenResponse } from '@rfs/contracts';

export interface LobbySource {
  /**
   * §12.0's `POST /session/open`, or the socket's `session.open` frame. ONCE per
   * page load — `core/session.ts` counts the calls and says so loudly on a
   * second. Over the socket this also BINDS the session to the connection.
   *
   * STEP 29: `playerId` is the id this browser kept, or `null`; it travels as
   * the `SessionOpenRequest` body. `core/session.ts` reads and keeps it — a
   * source only carries it.
   */
  openSession(playerId: string | null): Promise<SessionOpenResponse>;

  /** §12.0's `GET /games`, or the `games` frame. Asked on every lobby mount (step 05's ruling: no cache). */
  catalog(): Promise<GamesListResponse>;

  /**
   * STEP 31: `POST /player/name`, or the `player.name` frame — the session's
   * player takes this name. Resolves with the name AS STORED (trimmed); rejects
   * with the platform's refusal (400) for a name `checkPlayerName` refuses. On
   * this seam because the name is the player's, the same scope as the session
   * this seam already opens — not a game's, which is `SpinSource`'s.
   */
  setPlayerName(name: string): Promise<PlayerNameResponse>;

  /**
   * STEP 47: `POST /player/delete`, or the `player.delete` frame — DELETE
   * ACCOUNT. The session's player is RETIRED by the platform (nothing erased,
   * every session of theirs ended). Rejects with the platform's refusal: 409
   * while a round of theirs is still being settled (nothing changed), 401 when
   * the session has already ended. On this seam for `setPlayerName`'s reason:
   * it is about the player, not a game.
   */
  deletePlayer(): Promise<PlayerDeleteResponse>;

  /**
   * STEP 53: `POST /player/avatar`, or the `player.avatar` frame — the session's
   * player takes avatar 1..8. Resolves with the avatar AS STORED; rejects with
   * the platform's refusal (400) for anything else. `setPlayerName`'s twin.
   */
  setPlayerAvatar(avatar: number): Promise<PlayerAvatarResponse>;

  /**
   * STEP 53: `GET /player`, or the `player` frame — the session's player as
   * stored NOW (name, number, avatar). The profile panel asks on every open, so
   * a choice made in another tab shows without a reload.
   */
  readPlayer(): Promise<PlayerProfileResponse>;
}
