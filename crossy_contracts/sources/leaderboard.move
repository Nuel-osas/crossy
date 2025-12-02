module crossy_contracts::leaderboard {
    use sui::object::{Self, UID};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use sui::table::{Self, Table};
    use sui::event;
    use std::string::String;
    use sui::clock::{Self, Clock};

    /// Leaderboard object (shared object accessible to all)
    public struct Leaderboard has key {
        id: UID,
        /// Table mapping player address to their best score
        scores: Table<address, ScoreEntry>,
        /// Total number of players
        total_players: u64,
        /// All-time high score
        highest_score: u64,
        /// Address of the player with highest score
        top_player: address,
    }

    /// Individual score entry
    public struct ScoreEntry has store, drop, copy {
        score: u64,
        timestamp: u64,
        character_name: String,
    }

    /// Event emitted when a new score is submitted
    public struct ScoreSubmitted has copy, drop {
        player: address,
        score: u64,
        is_new_record: bool,
        timestamp: u64,
    }

    /// Event emitted when a new high score is achieved
    public struct NewHighScore has copy, drop {
        player: address,
        score: u64,
        character_name: String,
    }

    /// Initialize the leaderboard (creates a shared object)
    fun init(ctx: &mut TxContext) {
        let leaderboard = Leaderboard {
            id: object::new(ctx),
            scores: table::new(ctx),
            total_players: 0,
            highest_score: 0,
            top_player: @0x0,
        };

        transfer::share_object(leaderboard);
    }

    /// Submit a score to the leaderboard
    public entry fun submit_score(
        leaderboard: &mut Leaderboard,
        score: u64,
        character_name: String,
        clock: &Clock,
        ctx: &mut TxContext
    ) {
        let player = tx_context::sender(ctx);
        let timestamp = clock::timestamp_ms(clock);
        let mut is_new_record = false;

        let entry = ScoreEntry {
            score,
            timestamp,
            character_name,
        };

        // Check if player already has a score
        if (table::contains(&leaderboard.scores, player)) {
            let current_score = table::borrow(&leaderboard.scores, player);

            // Only update if new score is higher
            if (score > current_score.score) {
                table::remove(&mut leaderboard.scores, player);
                table::add(&mut leaderboard.scores, player, entry);
            }
        } else {
            // New player
            table::add(&mut leaderboard.scores, player, entry);
            leaderboard.total_players = leaderboard.total_players + 1;
        };

        // Check if this is a new all-time high score
        if (score > leaderboard.highest_score) {
            leaderboard.highest_score = score;
            leaderboard.top_player = player;
            is_new_record = true;

            event::emit(NewHighScore {
                player,
                score,
                character_name,
            });
        };

        event::emit(ScoreSubmitted {
            player,
            score,
            is_new_record,
            timestamp,
        });
    }

    /// Get a player's best score
    public fun get_player_score(
        leaderboard: &Leaderboard,
        player: address
    ): u64 {
        if (table::contains(&leaderboard.scores, player)) {
            let entry = table::borrow(&leaderboard.scores, player);
            entry.score
        } else {
            0
        }
    }

    /// Get the all-time high score
    public fun get_highest_score(leaderboard: &Leaderboard): u64 {
        leaderboard.highest_score
    }

    /// Get the top player address
    public fun get_top_player(leaderboard: &Leaderboard): address {
        leaderboard.top_player
    }

    /// Get total number of players
    public fun get_total_players(leaderboard: &Leaderboard): u64 {
        leaderboard.total_players
    }

    #[test_only]
    public fun init_for_testing(ctx: &mut TxContext) {
        init(ctx)
    }
}
