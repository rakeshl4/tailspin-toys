import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDatabase } from '../../db/test-helpers';
import { categories, publishers, games } from '../../db/schema';
import type { Database } from './db';
import {
    getAllGames,
    getAllGameIds,
    getGameById,
    getGames,
    getAllCategories,
    getAllPublishers,
} from './games';

async function seedGames(db: Database, count: number): Promise<void> {
    const [category] = await db
        .insert(categories)
        .values({ name: 'Strategy', description: 'cat' })
        .returning({ id: categories.id });
    const [publisher] = await db
        .insert(publishers)
        .values({ name: 'Pub One', description: 'pub' })
        .returning({ id: publishers.id });

    // Insert titles in reverse-alphabetical order to prove ordering is applied.
    for (let i = count; i >= 1; i--) {
        await db.insert(games).values({
            title: `Game ${String(i).padStart(2, '0')}`,
            description: `Description ${i}`,
            starRating: 4.2,
            categoryId: category.id,
            publisherId: publisher.id,
        });
    }
}

describe('games data-access helpers', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createTestDatabase();
    });

    it('returns all games ordered by title', async () => {
        await seedGames(db, 3);
        const all = await getAllGames(db);
        expect(all.map((g) => g.title)).toEqual(['Game 01', 'Game 02', 'Game 03']);
        expect(all[0].category).toEqual({ id: expect.any(Number), name: 'Strategy' });
        expect(all[0].publisher).toEqual({ id: expect.any(Number), name: 'Pub One' });
    });

    it('returns all game ids ordered by title', async () => {
        await seedGames(db, 3);
        const ids = await getAllGameIds(db);
        const all = await getAllGames(db);
        expect(ids).toEqual(all.map((g) => g.id));
    });

    it('fetches a single game by id', async () => {
        await seedGames(db, 2);
        const ids = await getAllGameIds(db);
        const game = await getGameById(db, ids[0]);
        expect(game?.title).toBe('Game 01');
    });

    it('returns null for a non-existent game', async () => {
        await seedGames(db, 2);
        expect(await getGameById(db, 99999)).toBeNull();
    });

    describe('filtering', () => {
        let strategyId: number;
        let puzzleId: number;
        let racingId: number;
        let pubAId: number;
        let pubBId: number;

        beforeEach(async () => {
            const cats = await db
                .insert(categories)
                .values([
                    { name: 'Strategy', description: 'c' },
                    { name: 'Puzzle', description: 'c' },
                    { name: 'Racing', description: 'c' },
                ])
                .returning({ id: categories.id });
            [strategyId, puzzleId, racingId] = cats.map((c) => c.id);
            const pubs = await db
                .insert(publishers)
                .values([
                    { name: 'Pub B', description: 'p' },
                    { name: 'Pub A', description: 'p' },
                ])
                .returning({ id: publishers.id });
            [pubBId, pubAId] = pubs.map((p) => p.id);
            await db.insert(games).values([
                { title: 'Alpha', description: 'd', categoryId: strategyId, publisherId: pubAId },
                { title: 'Bravo', description: 'd', categoryId: strategyId, publisherId: pubBId },
                { title: 'Charlie', description: 'd', categoryId: puzzleId, publisherId: pubAId },
                { title: 'Delta', description: 'd', categoryId: racingId, publisherId: pubBId },
            ]);
        });

        const titles = (list: { title: string }[]): string[] => list.map((g) => g.title);

        it('returns everything when no filters are provided', async () => {
            expect(titles(await getGames(db))).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta']);
            expect(titles(await getGames(db, { categoryIds: [], publisherId: null }))).toHaveLength(4);
        });

        it('filters by one or more categories', async () => {
            expect(titles(await getGames(db, { categoryIds: [strategyId] }))).toEqual(['Alpha', 'Bravo']);
            expect(titles(await getGames(db, { categoryIds: [puzzleId, racingId] }))).toEqual(['Charlie', 'Delta']);
        });

        it('filters by publisher', async () => {
            expect(titles(await getGames(db, { publisherId: pubAId }))).toEqual(['Alpha', 'Charlie']);
        });

        it('combines category and publisher filters', async () => {
            expect(titles(await getGames(db, { categoryIds: [strategyId], publisherId: pubBId }))).toEqual(['Bravo']);
            expect(await getGames(db, { categoryIds: [racingId], publisherId: pubAId })).toEqual([]);
        });

        it('lists categories and publishers ordered by name', async () => {
            expect((await getAllCategories(db)).map((c) => c.name)).toEqual(['Puzzle', 'Racing', 'Strategy']);
            expect((await getAllPublishers(db)).map((p) => p.name)).toEqual(['Pub A', 'Pub B']);
        });
    });
});
