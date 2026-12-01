class GameBacklogHome {

    // Locators
    searchField = '.search-input';
    searchButton = '.search-game-btn';
    gameCardName = '.game-card .game-info h3';
    gameCard = '.game-card';
    gamesGrid = '.games-grid';
    gridViewButton = '.game-view-toggle button:contains("Card view")';
    listViewButton = '.game-view-toggle button:contains("List view")';
    loadingMessage = 'p:contains("Loading games...")';


    // Actions
    searchGame(gameName) {
        this.verifyGameCardsVisible();
        cy.intercept('GET', '**/igdb/search*').as('gameSearch');

        cy.get(this.searchField)
            .should('be.visible')
            .type(gameName);

        cy.get(this.searchButton)
            .should('be.visible')
            .click();

        cy.wait('@gameSearch')
            .its('response.statusCode')
            .should('eq', 200);
    }


    // Verification
    verifyGame(gameName) {
        this.verifyGameCardsVisible();

        cy.get(this.gameCardName)
            .filter((index, element) => {
                return element.textContent.trim() === gameName;
            })
            .should('have.length', 1);
    }

    verifyGameNotPresent(gameName) {
        this.verifyGameCardsVisible();

        cy.get(this.gameCardName)
            .filter((index, element) => {
                return element.textContent.trim() === gameName
            }).should('have.length', 0);

    }

    getGameCard(gameName) {
        return cy.get(this.gameCard).filter((_, card) => {
            const title = card.querySelector(this.gameCardName);
            return title && title.textContent.trim() === gameName;
        });
    }

    toggleFavourite(gameName) {
        this.getGameCard(gameName).find('.favourite-btn').focus().click();
    }

    selectGridView() {
        cy.get(this.gridViewButton).should('be.visible').click();
    }

    selectListView() {
        cy.get(this.listViewButton).should('be.visible').click();
    }

    verifyGridViewSelected() {
        cy.get(this.gridViewButton).should('have.attr', 'aria-pressed', 'true');
    }

    verifyListViewSelected() {
        cy.get(this.listViewButton).should('have.attr', 'aria-pressed', 'true');
    }


    verifyNoGameCardsVisible() {
        cy.get(this.loadingMessage)
            .should('not.exist');

        cy.get(this.gamesGrid)
            .should('be.visible');

        cy.get(this.gameCard)
            .should('not.exist');
    }


    verifyGameCardsVisible() {
        cy.get(this.loadingMessage)
            .should('not.exist');

        cy.get(this.gameCard)
            .should('be.visible');
    }
}

export default GameBacklogHome;