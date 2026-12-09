// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPopularGames } from "../../services/api";
import Home from "../Home";

vi.mock("../../services/api", () => ({
    getPopularGames: vi.fn(),
    searchGames: vi.fn(),
}));

vi.mock("../../components/GameCard", () => ({
    default: ({ game }) => <div>{game.name}</div>,
}));

describe("Home infinite popular games", () => {
    let observer;

    afterEach(() => {
        cleanup();
        observer?.disconnect();
        delete globalThis.IntersectionObserver;
        vi.clearAllMocks();
    });

    it("loads and appends the next page once when the bottom sentinel is reached", async () => {
        const firstPage = Array.from({ length: 30 }, (_, index) => ({
            id: index + 1,
            name: `Game ${index + 1}`,
            ...(index === 0 && {
                screenshots: [{
                    url: "//images.igdb.com/igdb/image/upload/t_thumb/screenshot.jpg",
                    width: 1920,
                    height: 1080,
                }],
            }),
        }));
        const nextPage = [{ id: 31, name: "Game 31" }];

        getPopularGames.mockImplementation(async (offset) => (
            offset === 0 ? firstPage : nextPage
        ));

        globalThis.IntersectionObserver = class {
            constructor(callback, options) {
                this.callback = callback; //this call back is defined in Home.jsx and is called when the bottom sentinel is reached. It triggers the loading of the next page of popular games.
                this.options = options;
                observer = this;
            }

            observe() { }
            disconnect() { }
        };

        render(<Home />);

        expect(await screen.findByText("Game 1")).toBeInTheDocument(); //getPopularGames(0) resolves asynchronously, so "Game 1" isn’t in the page immediately after render().
        expect(getPopularGames).toHaveBeenNthCalledWith(1, 0); //checks that getPopularGames was called and that the first call had parameter "0"
        await waitFor(() => expect(observer).toBeDefined());
        expect(observer.options).toEqual({ rootMargin: "0px 0px 600px 0px" });

        // Simulate the bottom sentinel being reached twice to ensure that the next page is loaded only once
        // React's act() ensures that React processes state updates and their resulting component changes before your test continues.
        // Since triggering the observer can cause state updates in your Home component, wrapping it in act() ensures those updates are properly processed before you make your assertions.
        await act(async () => {
            const entry = { isIntersecting: true };
            observer.callback([entry]);//simulate the bottom sentinel being reached, by passing in what the browser would provide
            observer.callback([entry]);
        });

        expect(await screen.findByText("Game 31")).toBeInTheDocument();
        expect(getPopularGames).toHaveBeenCalledTimes(2);
        expect(getPopularGames).toHaveBeenNthCalledWith(2, 30); //checks that getPopularGames was called and that the second call had parameter "30"
    });

    it("uses the first landscape artwork from the most popular games", async () => {
        getPopularGames.mockResolvedValue([
            { id: 1, name: "Most Popular Game" },
            {
                id: 2,
                name: "Next Popular Game",
                artworks: [{
                    url: "//images.igdb.com/igdb/image/upload/t_thumb/artwork.jpg",
                    width: 1920,
                    height: 1080,
                }],
            },
        ]);

        const { container } = render(<Home />);

        await screen.findByText("Most Popular Game");

        expect(container.querySelector(".home").style.getPropertyValue("--home-background-image"))
            .toBe('url("https://images.igdb.com/igdb/image/upload/t_1080p/artwork.jpg")');
    });

    it("checks subsequent popular pages when the initial page has no landscape image", async () => {
        const firstPage = Array.from({ length: 30 }, (_, index) => ({
            id: index + 1,
            name: `Game ${index + 1}`,
        }));
        const nextPage = [{
            id: 31,
            name: "Game 31",
            screenshots: [{
                url: "//images.igdb.com/igdb/image/upload/t_thumb/screenshot.jpg",
                width: 1920,
                height: 1080,
            }],
        }];
        getPopularGames.mockImplementation(async (offset) => (
            offset === 0 ? firstPage : nextPage
        ));
        globalThis.IntersectionObserver = class {
            observe() { }
            disconnect() { }
        };

        const { container } = render(<Home />);

        await screen.findByText("Game 1");
        await waitFor(() => {
            expect(container.querySelector(".home").style.getPropertyValue("--home-background-image"))
                .toBe('url("https://images.igdb.com/igdb/image/upload/t_1080p/screenshot.jpg")');
        });
        expect(getPopularGames).toHaveBeenCalledWith(30);
    });

});
