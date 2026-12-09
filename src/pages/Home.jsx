import GameCard from "../components/GameCard";
import GameViewToggle from "../components/GameViewToggle";
import useGameView from "../hooks/useGameView";
import { useState, useEffect, useRef, useCallback } from "react";
import { getPopularGames, searchGames } from "../services/api";
import { getLandscapeImageUrl } from "../utils/gameImages";
import "../css/Home.css";

const POPULAR_GAMES_PAGE_SIZE = 30;

function Home() {
    const [searchQuery, setSearchQuery] = useState("");
    const [games, setGames] = useState([]);
    const [backgroundImageUrl, setBackgroundImageUrl] = useState(null);
    const [gameView, setGameView] = useGameView();
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [loadMoreError, setLoadMoreError] = useState(null);
    const [isPopularMode, setIsPopularMode] = useState(true);
    const [hasMore, setHasMore] = useState(true);
    const bottomSentinelRef = useRef(null);
    const nextOffsetRef = useRef(0);
    const isPopularModeRef = useRef(true);
    const loadingMoreRef = useRef(false);

    useEffect(() => {
        let cancelled = false;

        const findBackgroundImage = async (offset) => {
            try {
                while (!cancelled) {
                    const nextGames = await getPopularGames(offset);
                    if (cancelled) return;

                    const imageUrl = getLandscapeImageUrl(nextGames);
                    if (imageUrl) {
                        setBackgroundImageUrl(imageUrl);
                        return;
                    }

                    if (nextGames.length < POPULAR_GAMES_PAGE_SIZE) return;
                    offset += nextGames.length;
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Failed to find a landscape game background", error);
                }
            }
        };

        const loadPopularGames = async () => {
            try {
                const popularGames = await getPopularGames(0);
                if (cancelled) return;

                setGames(popularGames);
                const imageUrl = getLandscapeImageUrl(popularGames);
                if (imageUrl) {
                    setBackgroundImageUrl(imageUrl);
                } else if (popularGames.length === POPULAR_GAMES_PAGE_SIZE) {
                    findBackgroundImage(popularGames.length);
                }
                nextOffsetRef.current = popularGames.length;
                setHasMore(popularGames.length === POPULAR_GAMES_PAGE_SIZE);
            } catch (error) {
                if (cancelled) return;
                console.log(error);
                setError("Failed to fetch popular games. Please try again later.");
                setHasMore(false);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadPopularGames();

        return () => {
            cancelled = true;
        };
    }, []);

    const loadNextPopularGames = useCallback(async () => {
        /*
            This needs to be useCallback because it helps the scroll observer stay in place,
            instead of being reset whenever the page renders. 
            Note: The scroll observer is inside useEffect() and uses loadNextPopularGames 
            as a dependency, so if this function is re-created, the useEffect cleanup
            will trigger disconnecting the current observer and creating a new one.
        */
        if (!isPopularModeRef.current || loadingMoreRef.current) return;

        loadingMoreRef.current = true;
        setLoadingMore(true);
        setLoadMoreError(null);

        try {
            const nextGames = await getPopularGames(nextOffsetRef.current);
            if (!isPopularModeRef.current) return;

            nextOffsetRef.current += nextGames.length;
            setGames((currentGames) => {
                const existingIds = new Set(currentGames.map((game) => game.id));
                const uniqueNextGames = nextGames.filter((game) => {
                    if (existingIds.has(game.id)) return false; //exclude this game
                    existingIds.add(game.id);
                    return true; //include this game
                });
                return [...currentGames, ...uniqueNextGames];
            });
            setHasMore(nextGames.length === POPULAR_GAMES_PAGE_SIZE);
            /* 
                Checks whether the API returned a full page of games
                If it returned fewer than 30, it assumes it reached the end and stops trying to fetch more.
            */
        } catch (error) {
            if (isPopularModeRef.current) {
                console.log(error);
                setLoadMoreError("Failed to load more popular games.");
            }
        } finally {
            loadingMoreRef.current = false;
            setLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        const sentinel = bottomSentinelRef.current;
        /*
            Note: useEffect runs after React commits the JSX render of this page.
            So by the time the line above runs, bottomSentinelRef.current is already
            pointing at "<div ref={bottomSentinelRef} className="games-load-more">" (see below)
            if the div was not rendered, the safe guard below handles it
        */
        if (!sentinel || !isPopularMode || !hasMore || loading || loadMoreError) return;

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) loadNextPopularGames(); //When "sentinel" (entry) enters the watch area, fetch more games
        }, { rootMargin: "0px 0px 400px 0px" }); //The rootMargin is set to 400px so that the next page of games starts loading before the user reaches the bottom of the list, providing a smoother experience.

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, isPopularMode, loadMoreError, loading, loadNextPopularGames]);

    const handleSearch = async (event) => {
        event.preventDefault();
        if (!searchQuery.trim()) {
            alert("Please enter a search query.");
            return;
        }
        if (loading) return; // Prevent multiple searches while loading

        //Prevents loading more games when using search
        isPopularModeRef.current = false;
        setIsPopularMode(false);
        setHasMore(false);

        setLoading(true); //After the user clicks the search button, set loading to true so that the user knows that the search is being processed. This will also prevent multiple searches while loading.
        try {
            const searchResults = await searchGames(searchQuery);
            setGames(searchResults);
            setError(null); // Clear any previous errors
            setLoadMoreError(null);
        } catch (error) {
            console.log(error);
            setError("Failed to fetch search results. Please try again later.");
        } finally {
            setLoading(false);
        }

    }

    return <div
        className="home"
        style={{
            "--home-background-image": backgroundImageUrl
                ? `url("${backgroundImageUrl}")`
                : "none",
        }}
    >
        <h1 className="home-title">Welcome to your Game Backlog</h1>

        <form onSubmit={handleSearch} className="search-form">
            <input
                type="text"
                placeholder="Search games..."
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="search-game-btn">
                Search Game
            </button>
        </form>


        {/* Display the list of games */}
        <GameViewToggle
            view={gameView}
            onChange={setGameView}
            className="home-view-toggle"
        />
        <div className={`games-grid${gameView === "list" ? " games-list-view" : ""}`}>
            {games.map(
                (game) => <GameCard key={game.id} game={game} layout={gameView} />
            )}
        </div>
        {isPopularMode && hasMore && (
            <div ref={bottomSentinelRef} className="games-load-more">
                {loadingMore && <p role="status">Loading more games...</p>}
                {loadMoreError && (
                    <>
                        <p role="alert">{loadMoreError}</p>
                        <button type="button" onClick={loadNextPopularGames}>
                            Try again
                        </button>
                    </>
                )}
            </div>
        )}
        {loading && <p>Loading games...</p>}
        {error && <p>{error}</p>}
    </div>
}

export default Home;