module crossy_contracts::crossy_contracts {
    use sui::object::{Self, UID};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use sui::table::{Self, Table};
    use sui::event;
    use sui::clock::{Self, Clock};

    /// Global game statistics
    public struct GameStats has key {
        id: UID,
        /// Total games played across all players
        total_games: u64,
        /// Total scores accumulated
        total_score: u64,
        /// Highest score ever achieved
        highest_score: u64,
        /// Player with highest score
        top_player: address,
        /// Average score across all games
        average_score: u64,
        /// Player lifetime stats
        player_stats: Table<address, PlayerStats>,
    }

    /// Individual player statistics
    public struct PlayerStats has store, drop, copy {
        /// Total games played by this player
        games_played: u64,
        /// Best score achieved
        best_score: u64,
        /// Total score across all games
        total_score: u64,
        /// Last time player submitted a score
        last_played: u64,
    }

    /// Game session object - created when game starts
    public struct GameSession has key {
        id: UID,
        /// Player address (main wallet)
        player: address,
        /// Delegator address (for seamless signing)
        delegator: address,
        /// Game start time
        start_time: u64,
        /// Is this session active
        is_active: bool,
        /// Final score (set when game ends)
        final_score: u64,
        /// Total moves made
        total_moves: u64,
        /// Current position X (left/right)
        current_x_position: u64,
        /// Current position Y (up/down)
        current_y_position: u64,
        /// Current position Z (forward progress)
        current_z_position: u64,
    }

    /// Event when game starts
    public struct GameStarted has copy, drop {
        session_id: address,
        player: address,
        delegator: address,
        start_time: u64,
    }

    /// Event when game ends with score
    public struct GameEnded has copy, drop {
        session_id: address,
        player: address,
        score: u64,
        duration_ms: u64,
        is_new_personal_best: bool,
        is_new_global_record: bool,
    }

    /// Event when a move is recorded
    public struct MoveRecorded has copy, drop {
        session_id: address,
        player: address,
        move_number: u64,
        new_x_position: u64,
        new_y_position: u64,
        new_z_position: u64,
        timestamp: u64,
    }

    /// Error codes
    const ESessionNotActive: u64 = 1;
    const ENotSessionOwner: u64 = 2;
    const ESessionAlreadyEnded: u64 = 3;
    const EScoreTooLow: u64 = 4;

    /// Initialize game stats (called once during contract deployment)
    fun init(ctx: &mut TxContext) {
        let stats = GameStats {
            id: object::new(ctx),
            total_games: 0,
            total_score: 0,
            highest_score: 0,
            top_player: @0x0,
            average_score: 0,
            player_stats: table::new(ctx),
        };

        transfer::share_object(stats);
    }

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
            total_moves: 0,
            current_x_position: 0,
            current_y_position: 0,
            current_z_position: 0,
        };

        let session_id = object::uid_to_address(&session.id);

        event::emit(GameStarted {
            session_id,
            player,
            delegator,
            start_time,
        });

        // Share the session object so it can be mutated for move recording
        transfer::share_object(session);
    }

    /// Record a move on-chain (called by delegator for each movement)
    public entry fun record_move(
        session: &mut GameSession,
        new_x_position: u64,
        new_y_position: u64,
        new_z_position: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let sender = tx_context::sender(ctx);

        // Validate session is active and sender is authorized
        assert!(session.is_active, ESessionAlreadyEnded);
        assert!(
            session.player == sender || session.delegator == sender,
            ENotSessionOwner
        );

        // Update move count and position
        session.total_moves = session.total_moves + 1;
        session.current_x_position = new_x_position;
        session.current_y_position = new_y_position;
        session.current_z_position = new_z_position;

        // Emit move event
        let session_id = object::uid_to_address(&session.id);
        event::emit(MoveRecorded {
            session_id,
            player: session.player,
            move_number: session.total_moves,
            new_x_position,
            new_y_position,
            new_z_position,
            timestamp: clock::timestamp_ms(clock),
        });
    }

    /// End game and submit score
    public entry fun end_game(
        session: &mut GameSession,
        stats: &mut GameStats,
        score: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let sender = tx_context::sender(ctx);

        // Validate session
        assert!(session.is_active, ESessionAlreadyEnded);
        // Allow EITHER the player OR the delegator to submit score (for seamless signing)
        assert!(
            session.player == sender || session.delegator == sender,
            ENotSessionOwner
        );
        assert!(score > 0, EScoreTooLow);

        let player = session.player;

        // Mark session as ended
        session.is_active = false;
        session.final_score = score;

        let end_time = clock::timestamp_ms(clock);
        let duration_ms = end_time - session.start_time;
        let session_id = object::uid_to_address(&session.id);

        // Update player stats
        let mut is_new_personal_best = false;
        if (table::contains(&stats.player_stats, player)) {
            let player_stats = table::borrow_mut(&mut stats.player_stats, player);
            player_stats.games_played = player_stats.games_played + 1;
            player_stats.total_score = player_stats.total_score + score;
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
            duration_ms,
            is_new_personal_best,
            is_new_global_record,
        });

        // Session remains as a shared object (marked inactive)
    }

    /// Get player statistics
    public fun get_player_stats(
        stats: &GameStats,
        player: address
    ): (u64, u64, u64) {
        if (table::contains(&stats.player_stats, player)) {
            let player_stats = table::borrow(&stats.player_stats, player);
            (
                player_stats.games_played,
                player_stats.best_score,
                player_stats.total_score
            )
        } else {
            (0, 0, 0)
        }
    }

    /// Get global game statistics
    public fun get_global_stats(stats: &GameStats): (u64, u64, u64, address) {
        (
            stats.total_games,
            stats.highest_score,
            stats.average_score,
            stats.top_player
        )
    }

    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx)
    }
}
