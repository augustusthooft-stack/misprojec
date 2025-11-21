// Blackjack Game Logic
class BlackjackGame {
    constructor() {
        this.balance = 10000;
        this.currentBet = 10;
        this.gameType = 'classic'; // 'classic' or 'freebet'
        this.deck = [];
        this.dealerHand = [];
        this.playerHands = [[]];
        this.currentHandIndex = 0;
        this.gameState = 'betting'; // 'betting', 'playing', 'dealer-turn', 'finished'
        this.sideBets = {
            insurance: { active: false, amount: 0 },
            perfectPairs: { active: false, amount: 0 },
            '21-3': { active: false, amount: 0 }
        };
        this.stats = {
            wins: 0,
            losses: 0,
            blackjacks: 0
        };
        this.freeBetAvailable = false;
        
        this.initializeGame();
    }

    initializeGame() {
        this.setupEventListeners();
        this.updateDisplay();
        this.loadStats();
    }

    setupEventListeners() {
        // Game type selection
        document.querySelectorAll('.game-type-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.game-type-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.gameType = e.target.dataset.type;
                this.updateGameRules();
                this.resetGame();
            });
        });

        // Bet controls
        document.getElementById('bet-amount').addEventListener('input', (e) => {
            this.currentBet = parseInt(e.target.value) || 1;
        });

        document.querySelectorAll('.chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const value = parseInt(chip.dataset.value);
                this.currentBet = value;
                document.getElementById('bet-amount').value = value;
            });
        });

        // Side bets
        document.getElementById('insurance-bet').addEventListener('change', (e) => {
            if (e.target.checked && this.dealerHand.length === 1 && this.dealerHand[0].value === 'A') {
                this.sideBets.insurance.amount = Math.floor(this.currentBet / 2);
                this.sideBets.insurance.active = true;
                this.updateSideBetDisplay();
            }
        });

        document.getElementById('perfect-pairs-bet').addEventListener('change', (e) => {
            this.sideBets.perfectPairs.active = e.target.checked;
            if (e.target.checked) {
                this.sideBets.perfectPairs.amount = parseInt(document.getElementById('pairs-amount').value) || 5;
            }
        });

        document.getElementById('21-3-bet').addEventListener('change', (e) => {
            this.sideBets['21-3'].active = e.target.checked;
            if (e.target.checked) {
                this.sideBets['21-3'].amount = parseInt(document.getElementById('21-3-amount').value) || 5;
            }
        });

        // Game actions
        document.getElementById('deal-btn').addEventListener('click', () => this.dealCards());
        document.getElementById('hit-btn').addEventListener('click', () => this.hit());
        document.getElementById('stand-btn').addEventListener('click', () => this.stand());
        document.getElementById('double-btn').addEventListener('click', () => this.doubleDown());
        document.getElementById('split-btn').addEventListener('click', () => this.split());
        document.getElementById('new-round-btn').addEventListener('click', () => this.resetGame());

        // Reset button
        document.getElementById('reset-btn').addEventListener('click', () => {
            if (confirm('Are you sure you want to reset? This will reset your balance to $1000 and clear all stats.')) {
                this.fullReset();
            }
        });

        // Music controls
        const music = document.getElementById('bg-music');
        const toggleMusic = document.getElementById('toggle-music');
        toggleMusic.addEventListener('click', () => {
            if (music.paused) {
                music.volume = 0.3;
                music.play().catch(() => {});
                toggleMusic.textContent = '🔇 Mute Music';
            } else {
                music.pause();
                toggleMusic.textContent = '🎵 Play Music';
            }
        });
    }

    createDeck() {
        const suits = ['♠', '♥', '♦', '♣'];
        const values = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        const deck = [];
        
        for (let suit of suits) {
            for (let value of values) {
                deck.push({ suit, value, color: (suit === '♥' || suit === '♦') ? 'red' : 'black' });
            }
        }
        
        // Shuffle deck
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        
        return deck;
    }

    dealCards() {
        if (this.currentBet > this.balance) {
            this.showMessage("Insufficient balance!", 'error');
            return;
        }

        // Deduct bets
        let totalBet = this.currentBet;
        if (this.sideBets.perfectPairs.active) totalBet += this.sideBets.perfectPairs.amount;
        if (this.sideBets['21-3'].active) totalBet += this.sideBets['21-3'].amount;
        
        if (totalBet > this.balance) {
            this.showMessage("Insufficient balance for all bets!", 'error');
            return;
        }

        this.balance -= totalBet;
        this.deck = this.createDeck();
        this.dealerHand = [];
        this.playerHands = [[]];
        this.currentHandIndex = 0;
        this.gameState = 'playing';

        // Deal initial cards
        this.playerHands[0].push(this.deck.pop());
        this.dealerHand.push(this.deck.pop());
        this.playerHands[0].push(this.deck.pop());
        this.dealerHand.push(this.deck.pop());

        // Check for side bet wins
        this.checkSideBets();

        // Check for blackjack
        if (this.getHandValue(this.playerHands[0]) === 21) {
            this.stats.blackjacks++;
            if (this.getHandValue(this.dealerHand) === 21) {
                this.showMessage("Both have Blackjack! Push.", 'info');
                this.balance += this.currentBet;
                this.gameState = 'finished';
            } else {
                this.showMessage("Blackjack! You win 3:2!", 'win');
                this.balance += Math.floor(this.currentBet * 2.5);
                this.stats.wins++;
                this.gameState = 'finished';
            }
        } else if (this.dealerHand[0].value === 'A') {
            // Insurance opportunity
            document.getElementById('insurance-bet').disabled = false;
        }

        // FreeBet: Check if free double/split available
        if (this.gameType === 'freebet') {
            this.freeBetAvailable = this.playerHands[0].length === 2;
        }

        this.updateDisplay();
        this.updateButtons();
    }

    checkSideBets() {
        const playerCards = this.playerHands[0];
        
        // Perfect Pairs check
        if (this.sideBets.perfectPairs.active && playerCards.length >= 2) {
            if (playerCards[0].value === playerCards[1].value) {
                const payout = playerCards[0].suit === playerCards[1].suit ? 25 : 6;
                const win = this.sideBets.perfectPairs.amount * payout;
                this.balance += win;
                this.showMessage(`Perfect Pairs! Win $${win}!`, 'win');
            }
        }

        // 21+3 check (first 3 cards: player's 2 + dealer's 1)
        if (this.sideBets['21-3'].active && playerCards.length >= 2 && this.dealerHand.length >= 1) {
            const threeCards = [...playerCards, this.dealerHand[0]];
            const values = threeCards.map(c => c.value).sort();
            const suits = threeCards.map(c => c.suit);
            
            // Suited three of a kind
            if (values[0] === values[1] && values[1] === values[2] && 
                suits[0] === suits[1] && suits[1] === suits[2]) {
                const win = this.sideBets['21-3'].amount * 100;
                this.balance += win;
                this.showMessage(`21+3 Suited Triple! Win $${win}!`, 'win');
            }
            // Three of a kind
            else if (values[0] === values[1] && values[1] === values[2]) {
                const win = this.sideBets['21-3'].amount * 30;
                this.balance += win;
                this.showMessage(`21+3 Triple! Win $${win}!`, 'win');
            }
            // Straight flush
            else if (this.isStraight(values) && suits[0] === suits[1] && suits[1] === suits[2]) {
                const win = this.sideBets['21-3'].amount * 40;
                this.balance += win;
                this.showMessage(`21+3 Straight Flush! Win $${win}!`, 'win');
            }
            // Flush
            else if (suits[0] === suits[1] && suits[1] === suits[2]) {
                const win = this.sideBets['21-3'].amount * 5;
                this.balance += win;
                this.showMessage(`21+3 Flush! Win $${win}!`, 'win');
            }
            // Straight
            else if (this.isStraight(values)) {
                const win = this.sideBets['21-3'].amount * 10;
                this.balance += win;
                this.showMessage(`21+3 Straight! Win $${win}!`, 'win');
            }
        }
    }

    isStraight(values) {
        const order = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        const indices = values.map(v => order.indexOf(v)).sort((a, b) => a - b);
        return (indices[1] === indices[0] + 1 && indices[2] === indices[1] + 1) ||
               (values.includes('A') && values.includes('K') && values.includes('Q'));
    }

    hit() {
        if (this.gameState !== 'playing') return;
        
        const currentHand = this.playerHands[this.currentHandIndex];
        currentHand.push(this.deck.pop());
        
        const value = this.getHandValue(currentHand);
        if (value > 21) {
            this.showMessage("Bust! Hand lost.", 'error');
            this.currentHandIndex++;
            if (this.currentHandIndex >= this.playerHands.length) {
                this.gameState = 'finished';
                this.stats.losses++;
            }
        }
        
        this.updateDisplay();
        this.updateButtons();
    }

    stand() {
        if (this.gameState !== 'playing') return;
        
        this.currentHandIndex++;
        if (this.currentHandIndex >= this.playerHands.length) {
            this.dealerTurn();
        } else {
            this.updateButtons();
        }
    }

    doubleDown() {
        if (this.gameState !== 'playing' || this.playerHands[this.currentHandIndex].length !== 2) return;
        
        const cost = (this.gameType === 'freebet' && this.freeBetAvailable) ? 0 : this.currentBet;
        if (cost > this.balance) {
            this.showMessage("Insufficient balance to double!", 'error');
            return;
        }
        
        this.balance -= cost;
        const currentHand = this.playerHands[this.currentHandIndex];
        currentHand.push(this.deck.pop());
        this.currentBet *= 2;
        
        const value = this.getHandValue(currentHand);
        if (value > 21) {
            this.showMessage("Bust after double!", 'error');
        }
        
        this.currentHandIndex++;
        if (this.currentHandIndex >= this.playerHands.length) {
            this.dealerTurn();
        } else {
            this.updateButtons();
        }
        
        this.freeBetAvailable = false;
        this.updateDisplay();
    }

    split() {
        if (this.gameState !== 'playing' || 
            this.playerHands[this.currentHandIndex].length !== 2 ||
            this.playerHands[this.currentHandIndex][0].value !== this.playerHands[this.currentHandIndex][1].value ||
            this.playerHands.length >= 2) return;
        
        const cost = (this.gameType === 'freebet' && this.freeBetAvailable) ? 0 : this.currentBet;
        if (cost > this.balance) {
            this.showMessage("Insufficient balance to split!", 'error');
            return;
        }
        
        this.balance -= cost;
        const card = this.playerHands[0].pop();
        this.playerHands.push([card]);
        this.playerHands[0].push(this.deck.pop());
        this.playerHands[1].push(this.deck.pop());
        
        this.freeBetAvailable = false;
        this.updateDisplay();
        this.updateButtons();
    }

    dealerTurn() {
        this.gameState = 'dealer-turn';
        this.updateButtons();
        
        // Reveal dealer's hidden card
        const revealInterval = setInterval(() => {
            while (this.getHandValue(this.dealerHand) < 17) {
                this.dealerHand.push(this.deck.pop());
            }
            
            clearInterval(revealInterval);
            this.evaluateHands();
        }, 500);
    }

    evaluateHands() {
        const dealerValue = this.getHandValue(this.dealerHand);
        const dealerBust = dealerValue > 21;
        
        // Check insurance
        if (this.sideBets.insurance.active) {
            if (dealerValue === 21 && this.dealerHand.length === 2) {
                const win = this.sideBets.insurance.amount * 2;
                this.balance += win;
                this.showMessage(`Insurance pays! Win $${win}!`, 'win');
            }
        }
        
        let totalWinnings = 0;
        
        this.playerHands.forEach((hand, index) => {
            const playerValue = this.getHandValue(hand);
            const playerBust = playerValue > 21;
            
            if (playerBust) {
                // Already lost
            } else if (dealerBust) {
                totalWinnings += this.currentBet * 2;
                this.stats.wins++;
            } else if (playerValue > dealerValue) {
                totalWinnings += this.currentBet * 2;
                this.stats.wins++;
            } else if (playerValue === dealerValue) {
                totalWinnings += this.currentBet; // Push
            } else {
                this.stats.losses++;
            }
        });
        
        this.balance += totalWinnings;
        
        if (totalWinnings > this.currentBet * this.playerHands.length) {
            this.showMessage(`You win $${totalWinnings - (this.currentBet * this.playerHands.length)}!`, 'win');
        } else if (totalWinnings < this.currentBet * this.playerHands.length) {
            this.showMessage("Dealer wins!", 'error');
        } else {
            this.showMessage("Push!", 'info');
        }
        
        this.gameState = 'finished';
        this.updateDisplay();
        this.updateButtons();
        this.saveStats();
    }

    getHandValue(hand) {
        let value = 0;
        let aces = 0;
        
        for (let card of hand) {
            if (card.value === 'A') {
                aces++;
                value += 11;
            } else if (['J', 'Q', 'K'].includes(card.value)) {
                value += 10;
            } else {
                value += parseInt(card.value);
            }
        }
        
        while (value > 21 && aces > 0) {
            value -= 10;
            aces--;
        }
        
        return value;
    }

    updateDisplay() {
        // Update balance
        document.getElementById('balance').textContent = this.balance;
        
        // Update dealer cards
        const dealerCardsEl = document.getElementById('dealer-cards');
        dealerCardsEl.innerHTML = '';
        this.dealerHand.forEach((card, index) => {
            if (index === 0 && this.gameState === 'playing' && this.dealerHand.length === 2) {
                dealerCardsEl.innerHTML += '<div class="card face-down">?</div>';
            } else {
                dealerCardsEl.innerHTML += this.createCardHTML(card);
            }
        });
        
        const dealerValue = this.gameState === 'playing' && this.dealerHand.length === 2 ? 
            `? + ${this.dealerHand[0].value === 'A' ? '?' : this.getCardValue(this.dealerHand[0])}` : 
            this.getHandValue(this.dealerHand);
        document.getElementById('dealer-value').textContent = `Value: ${dealerValue}`;
        
        // Update player hands
        this.playerHands.forEach((hand, handIndex) => {
            const cardsEl = document.getElementById(`player-cards-${handIndex}`);
            const valueEl = document.getElementById(`player-value-${handIndex}`);
            const handBlock = document.getElementById(`hand-${handIndex}-block`);
            
            if (handIndex === 0 || hand.length > 0) {
                handBlock.classList.remove('hidden');
                cardsEl.innerHTML = '';
                hand.forEach(card => {
                    cardsEl.innerHTML += this.createCardHTML(card);
                });
                valueEl.textContent = `Value: ${this.getHandValue(hand)}`;
            } else {
                handBlock.classList.add('hidden');
            }
        });
    }

    createCardHTML(card) {
        return `<div class="card ${card.color}">${card.value}${card.suit}</div>`;
    }

    getCardValue(card) {
        if (card.value === 'A') return 11;
        if (['J', 'Q', 'K'].includes(card.value)) return 10;
        return parseInt(card.value);
    }

    updateButtons() {
        const canAct = this.gameState === 'playing' && 
                      this.currentHandIndex < this.playerHands.length &&
                      this.getHandValue(this.playerHands[this.currentHandIndex]) < 21;
        
        document.getElementById('deal-btn').disabled = this.gameState !== 'betting';
        document.getElementById('hit-btn').disabled = !canAct;
        document.getElementById('stand-btn').disabled = !canAct;
        
        const currentHand = this.playerHands[this.currentHandIndex];
        const canDouble = canAct && currentHand.length === 2;
        const canSplit = canAct && currentHand.length === 2 && 
                        currentHand[0].value === currentHand[1].value &&
                        this.playerHands.length < 2;
        
        document.getElementById('double-btn').disabled = !canDouble;
        document.getElementById('split-btn').disabled = !canSplit;
        document.getElementById('new-round-btn').disabled = this.gameState !== 'finished';
        document.getElementById('new-round-btn').classList.toggle('hidden', this.gameState !== 'finished');
        
        // Update insurance
        document.getElementById('insurance-bet').disabled = 
            !(this.gameState === 'playing' && this.dealerHand.length === 1 && this.dealerHand[0].value === 'A');
    }

    updateSideBetDisplay() {
        document.getElementById('insurance-amount').textContent = this.sideBets.insurance.amount;
    }

    updateGameRules() {
        const rulesEl = document.getElementById('game-rules');
        if (this.gameType === 'freebet') {
            rulesEl.innerHTML = '<p><strong>FreeBet Blackjack Rules:</strong> Free double and split on qualifying hands! Dealer stands on soft 17. Blackjack pays 3:2.</p>';
        } else {
            rulesEl.innerHTML = '<p><strong>Classic Blackjack Rules:</strong> Dealer stands on soft 17. Blackjack pays 3:2. Double and split allowed.</p>';
        }
    }

    showMessage(text, type = 'info') {
        const messagesEl = document.getElementById('messages');
        messagesEl.textContent = text;
        messagesEl.className = `messages ${type}`;
        setTimeout(() => {
            messagesEl.textContent = '';
            messagesEl.className = 'messages';
        }, 3000);
    }

    resetGame() {
        this.dealerHand = [];
        this.playerHands = [[]];
        this.currentHandIndex = 0;
        this.gameState = 'betting';
        this.sideBets.insurance = { active: false, amount: 0 };
        document.getElementById('insurance-bet').checked = false;
        this.freeBetAvailable = false;
        this.updateDisplay();
        this.updateButtons();
    }

    fullReset() {
        // Reset balance and stats
        this.balance = 10000;
        
        
        // Clear localStorage
        localStorage.removeItem('blackjackStats');
        localStorage.removeItem('blackjackBalance');
        
        // Reset game state
        this.resetGame();
        
        // Update display
        this.updateDisplay();
        this.loadStats(); // This will update the stats display
        
        this.showMessage("Game reset! Balance restored to $10000.", 'info');
    }

    saveStats() {
        localStorage.setItem('blackjackStats', JSON.stringify(this.stats));
        localStorage.setItem('blackjackBalance', this.balance.toString());
    }

    loadStats() {
        const savedStats = localStorage.getItem('blackjackStats');
        const savedBalance = localStorage.getItem('blackjackBalance');
        
        if (savedStats) {
            this.stats = JSON.parse(savedStats);
        }
        if (savedBalance) {
            this.balance = parseInt(savedBalance);
        }
        
        document.getElementById('wins').textContent = this.stats.wins;
        document.getElementById('losses').textContent = this.stats.losses;
        document.getElementById('blackjacks').textContent = this.stats.blackjacks;
    }
}

// Initialize game when page loads
let game;
document.addEventListener('DOMContentLoaded', () => {
    game = new BlackjackGame();
});
