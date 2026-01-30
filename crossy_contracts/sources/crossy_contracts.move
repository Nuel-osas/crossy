module crossy_contracts::crossy_contracts {
    use sui::object::{Self, UID};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use sui::table::{Self, Table};
    use sui::event;
    use sui::clock::{Self, Clock};

    // ============ MOVE DIRECTION CONSTANTS ============
    const MOVE_UP: u8 = 0;
    const MOVE_DOWN: u8 = 1;
    const MOVE_LEFT: u8 = 2;
    const MOVE_RIGHT: u8 = 3;

    // ============ ERROR CODES ============
    const ESessionNotActive: u64 = 1;
    const ENotSessionOwner: u64 = 2;
    const ESessionAlreadyEnded: u64 = 3;
    const EScoreTooLow: u64 = 4;
    const EInvalidDirection: u64 = 5;

    // ============ STRUCTS ============

    /// Global game statistics
    public struct GameStats has key {
        id: UID,
        total_games: u64,
        total_score: u64,
        highest_score: u64,
        top_player: address,
        average_score: u64,
        total_moves: u64,  // Track total moves across all games
        player_stats: Table<address, PlayerStats>,
    }

    /// Individual player statistics
    public struct PlayerStats has store, drop, copy {
        games_played: u64,
        best_score: u64,
        total_score: u64,
        total_moves: u64,  // Track total moves by player
        last_played: u64,
    }

    /// Game session object - created when game starts
    public struct GameSession has key {
        id: UID,
        player: address,
        delegator: address,
        start_time: u64,
        is_active: bool,
        final_score: u64,
        move_count: u64,           // Number of moves in this session
        last_position_x: u64,      // Last known X position
        last_position_z: u64,      // Last known Z position (forward progress)
    }

    // ============ EVENTS ============

    /// Event when game starts
    public struct GameStarted has copy, drop {
        session_id: address,
        player: address,
        delegator: address,
        start_time: u64,
    }

    /// Event when a move is recorded - streamable via gRPC
    public struct MoveRecorded has copy, drop {
        session_id: address,
        player: address,
        move_number: u64,
        direction: u8,        // 0=up, 1=down, 2=left, 3=right
        position_x: u64,
        position_z: u64,
        timestamp: u64,
    }

    /// Event when game ends with score
    public struct GameEnded has copy, drop {
        session_id: address,
        player: address,
        score: u64,
        total_moves: u64,
        duration_ms: u64,
        is_new_personal_best: bool,
        is_new_global_record: bool,
    }

    // ============ INIT ============

    /// Initialize game stats (called once during contract deployment)
    fun init(ctx: &mut TxContext) {
        let stats = GameStats {
            id: object::new(ctx),
            total_games: 0,
            total_score: 0,
            highest_score: 0,
            top_player: @0x0,
            average_score: 0,
            total_moves: 0,
            player_stats: table::new(ctx),
        };

        transfer::share_object(stats);
    }

    // ============ GAME FUNCTIONS ============

    /// Start a new game session
    public entry fun start_game(
        delegator: address,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let player = tx_context::sender(ctx);
        let start_time = clock::timestamp_ms(clock);

        let session = GameSession {
            id: object::new(ctx),
            player,
            delegator,
            start_time,
            is_active: true,
            final_score: 0,
            move_count: 0,
            last_position_x: 0,
            last_position_z: 0,
        };

        let session_id = object::uid_to_address(&session.id);

        event::emit(GameStarted {
            session_id,
            player,
            delegator,
            start_time,
        });

        // Share session so delegator can also access it
        transfer::share_object(session);
    }

    /// Record a player move - called for every movement action
    /// This showcases Sui's speed - each move is an on-chain transaction
    public entry fun record_move(
        session: &mut GameSession,
        direction: u8,
        position_x: u64,
        position_z: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let sender = tx_context::sender(ctx);

        // Validate session is active
        assert!(session.is_active, ESessionNotActive);

        // Allow player OR delegator to record moves
        assert!(
            session.player == sender || session.delegator == sender,
            ENotSessionOwner
        );

        // Validate direction (0-3)
        assert!(direction <= 3, EInvalidDirection);

        // Increment move count
        session.move_count = session.move_count + 1;

        // Update position
        session.last_position_x = position_x;
        session.last_position_z = position_z;

        let session_id = object::uid_to_address(&session.id);
        let timestamp = clock::timestamp_ms(clock);

        // Emit move event for gRPC streaming
        event::emit(MoveRecorded {
            session_id,
            player: session.player,
            move_number: session.move_count,
            direction,
            position_x,
            position_z,
            timestamp,
        });
    }

    /// End game and submit score
    public entry fun end_game(
        session: GameSession,
        stats: &mut GameStats,
        score: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let sender = tx_context::sender(ctx);

        // Validate session
        assert!(session.is_active, ESessionAlreadyEnded);
        assert!(
            session.player == sender || session.delegator == sender,
            ENotSessionOwner
        );
        assert!(score > 0, EScoreTooLow);

        let player = session.player;
        let total_moves = session.move_count;

        let end_time = clock::timestamp_ms(clock);
        let duration_ms = end_time - session.start_time;
        let session_id = object::uid_to_address(&session.id);

        // Update global move count
        stats.total_moves = stats.total_moves + total_moves;

        // Update player stats
        let mut is_new_personal_best = false;
        if (table::contains(&stats.player_stats, player)) {
            let player_stats = table::borrow_mut(&mut stats.player_stats, player);
            player_stats.games_played = player_stats.games_played + 1;
            player_stats.total_score = player_stats.total_score + score;
            player_stats.total_moves = player_stats.total_moves + total_moves;
            player_stats.last_played = end_time;

            if (score > player_stats.best_score) {
                player_stats.best_score = score;
                is_new_personal_best = true;
            };
        } else {
            // New player
            let new_stats = PlayerStats {
                games_played: 1,
                best_score: score,
                total_score: score,
                total_moves: total_moves,
                last_played: end_time,
            };
            table::add(&mut stats.player_stats, player, new_stats);
            is_new_personal_best = true;
        };

        // Update global stats
        stats.total_games = stats.total_games + 1;
        stats.total_score = stats.total_score + score;
        stats.average_score = stats.total_score / stats.total_games;

        let mut is_new_global_record = false;
        if (score > stats.highest_score) {
            stats.highest_score = score;
            stats.top_player = player;
            is_new_global_record = true;
        };

        // Emit event
        event::emit(GameEnded {
            session_id,
            player,
            score,
            total_moves,
            duration_ms,
            is_new_personal_best,
            is_new_global_record,
        });

        // Delete the session
        let GameSession {
            id,
            player: _,
            delegator: _,
            start_time: _,
            is_active: _,
            final_score: _,
            move_count: _,
            last_position_x: _,
            last_position_z: _,
        } = session;
        object::delete(id);
    }

    // ============ VIEW FUNCTIONS ============

    /// Get player statistics
    public fun get_player_stats(
        stats: &GameStats,
        player: address
    ): (u64, u64, u64, u64) {
        if (table::contains(&stats.player_stats, player)) {
            let player_stats = table::borrow(&stats.player_stats, player);
            (
                player_stats.games_played,
                player_stats.best_score,
                player_stats.total_score,
                player_stats.total_moves
            )
        } else {
            (0, 0, 0, 0)
        }
    }

    /// Get global game statistics
    public fun get_global_stats(stats: &GameStats): (u64, u64, u64, u64, address) {
        (
            stats.total_games,
            stats.highest_score,
            stats.average_score,
            stats.total_moves,
            stats.top_player
        )
    }

    /// Get session info
    public fun get_session_info(session: &GameSession): (address, u64, u64, u64, bool) {
        (
            session.player,
            session.move_count,
            session.last_position_x,
            session.last_position_z,
            session.is_active
        )
    }

    // ============ CONSTANTS GETTERS ============

    public fun direction_up(): u8 { MOVE_UP }
    public fun direction_down(): u8 { MOVE_DOWN }
    public fun direction_left(): u8 { MOVE_LEFT }
    public fun direction_right(): u8 { MOVE_RIGHT }

    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx)
    }
}
