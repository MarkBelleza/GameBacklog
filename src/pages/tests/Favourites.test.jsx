// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGameContext } from '../../contexts/GameContext';
import { getGameImages } from '../../services/api';
import Favourites from '../Favourites';

vi.mock('../../contexts/GameContext', () => ({
    useGameContext: vi.fn(),
}));

vi.mock('../../contexts/AuthContext', () => ({
    useAuthContext: () => ({ user: null }),
}));

vi.mock('../../services/api', () => ({
    getGameImages: vi.fn(),
}));

vi.mock('../../components/GameCard', () => ({
    default: ({ game }) => <span>{game.name}</span>,
}));

vi.mock('../../components/NoticeBox', () => ({
    default: () => null,
}));

describe('Favourites completion indicator', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('combines playing, finished, and dropped games into the displayed percentage', () => {
        const games = [
            { id: 1, name: 'Finished game' },
            { id: 2, name: 'Dropped game' },
            { id: 3, name: 'Playing game' },
            { id: 4, name: 'Uncategorized game' },
        ];
        const statuses = {
            1: 'Finished',
            2: 'Dropped',
            3: 'Playing',
        };
        useGameContext.mockReturnValue({
            favourites: games,
            getGameScore: vi.fn(),
            getGameStatus: (gameId) => statuses[gameId] ?? null,
            getGamePlatform: vi.fn().mockReturnValue(''),
        });
        getGameImages.mockResolvedValue({ artworks: [], screenshots: [] });

        render(<Favourites />);

        expect(screen.getByRole('progressbar', { name: 'Games with a completion status' }))
            .toHaveAttribute('aria-valuenow', '50');
        expect(screen.getByText('50%')).toBeInTheDocument();
        expect(document.querySelector('.favourites-progress-finished')).toHaveStyle({ width: '50%' });
        expect(document.querySelector('.favourites-progress-playing')).toHaveStyle({ width: '25%' });
        expect(document.querySelector('.favourites-progress-uncategorized')).toHaveStyle({ width: '25%' });
        expect(document.querySelector('.favourites-progress-finished'))
            .toHaveAttribute('aria-label', 'Finished & Dropped: 2 games (50%)');
        expect(document.querySelector('.favourites-progress-finished'))
            .toHaveAttribute('title', 'Finished & Dropped: 2 games (50%)');
        expect(document.querySelector('.favourites-progress-playing'))
            .toHaveAttribute('aria-label', 'Playing: 1 game (25%)');
        expect(document.querySelector('.favourites-progress-uncategorized'))
            .toHaveAttribute('aria-label', 'Uncategorized: 1 game (25%)');
    });

    it('randomly checks backlog games until it finds a landscape image', async () => {
        const games = [
            { id: 1, name: 'Has landscape image' },
            { id: 2, name: 'No landscape image' },
        ];
        useGameContext.mockReturnValue({
            favourites: games,
            getGameScore: vi.fn(),
            getGameStatus: () => null,
            getGamePlatform: vi.fn().mockReturnValue(''),
        });
        vi.spyOn(Math, 'random').mockReturnValue(0);
        getGameImages.mockImplementation(async (gameId) => (
            gameId === 2
                ? { artworks: [], screenshots: [] }
                : {
                    artworks: [],
                    screenshots: [{
                        url: '//images.igdb.com/igdb/image/upload/t_thumb/screenshot.jpg',
                        width: 1920,
                        height: 1080,
                    }],
                }
        ));

        render(<Favourites />);

        await waitFor(() => {
            expect(document.querySelector('.favourites').style.getPropertyValue('--backlog-background-image'))
                .toBe('url("https://images.igdb.com/igdb/image/upload/t_1080p/screenshot.jpg")');
        });
        expect(getGameImages).toHaveBeenNthCalledWith(1, 2);
        expect(getGameImages).toHaveBeenNthCalledWith(2, 1);
    });

    it('filters backlog games by platform, including games without a platform', async () => {
        const user = userEvent.setup();
        const games = [
            { id: 1, name: 'Steam game' },
            { id: 2, name: 'Xbox game' },
            { id: 3, name: 'Unassigned game' },
        ];
        const platforms = { 1: 'Steam', 2: 'Xbox' };
        useGameContext.mockReturnValue({
            favourites: games,
            getGameScore: vi.fn(),
            getGameStatus: () => null,
            getGamePlatform: (gameId) => platforms[gameId] ?? '',
        });
        getGameImages.mockResolvedValue({ artworks: [], screenshots: [] });

        render(<Favourites />);

        const platformDropdown = screen.getByText('Platform: All').closest('details');
        const platformOptions = within(platformDropdown);
        await user.click(platformOptions.getByRole('checkbox', { name: 'All' }));
        await user.click(platformOptions.getByRole('checkbox', { name: 'Steam' }));

        const steamOption = platformOptions.getByRole('checkbox', { name: 'Steam' }).closest('label');
        expect(steamOption).toHaveClass('platform-filter-steam');
        expect(screen.getByText('Steam game')).toBeInTheDocument();
        expect(screen.queryByText('Xbox game')).not.toBeInTheDocument();
        expect(screen.queryByText('Unassigned game')).not.toBeInTheDocument();

        await user.click(platformOptions.getByRole('checkbox', { name: 'Steam' }));
        await user.click(platformOptions.getByRole('checkbox', { name: 'No platform' }));

        expect(screen.getByText('Unassigned game')).toBeInTheDocument();
        expect(screen.queryByText('Steam game')).not.toBeInTheDocument();
        expect(screen.queryByText('Xbox game')).not.toBeInTheDocument();
    });
});
