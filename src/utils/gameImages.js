export function getLandscapeImageUrl(games) {
    for (const game of games) {
        const image = [
            ...(game.artworks || []),
            ...(game.screenshots || []),
        ].find((candidate) =>
            candidate?.url && candidate.width > candidate.height
        );

        if (image) {
            const url = image.url.startsWith("//") ? `https:${image.url}` : image.url;
            return url.replace("t_thumb", "t_1080p");
        }
    }

    return null;
}
