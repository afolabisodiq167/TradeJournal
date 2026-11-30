// ========================================
// TRADEJOURNAL - APPLICATION LOGIC
// ========================================

const STORAGE_KEY = "tradeJournalTrades";

let trades = [];

try {
    const savedTrades = localStorage.getItem(STORAGE_KEY);
    trades = savedTrades ? JSON.parse(savedTrades) : [];

    if (!Array.isArray(trades)) {
        trades = [];
    }
} catch (error) {
    console.error("Could not load saved trades:", error);
    trades = [];
}

const tradeForm = document.getElementById("tradeForm");
const tradeTableBody = document.getElementById("tradeTableBody");
const tradeSubmitButton = tradeForm.querySelector('button[type="submit"]');

const totalTradesElement = document.getElementById("totalTrades");
const totalPnLElement = document.getElementById("totalPnL");
const winRateElement = document.getElementById("winRate");
const winningTradesElement = document.getElementById("winningTrades");

let performanceChart = null;
let editingTradeId = null;

// ========================================
// SAVE TRADES
// ========================================

function saveTrades() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trades));
        return true;
    } catch (error) {
        alert("Could not save your trades. Check your browser storage.");
        console.error(error);
        return false;
    }
}


// ========================================
// FORMAT MONEY
// ========================================

function formatMoney(amount) {
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}


// ========================================
// UPDATE DASHBOARD
// ========================================

function updateDashboard() {
    const completedTrades = trades.filter(
        trade => Number.isFinite(Number(trade.result))
    );

    const totalTrades = completedTrades.length;

    const totalProfit = completedTrades.reduce(
        (sum, trade) => sum + Number(trade.result),
        0
    );

    const winningTrades = completedTrades.filter(
        trade => Number(trade.result) > 0
    ).length;

    const winRate = totalTrades > 0
        ? (winningTrades / totalTrades) * 100
        : 0;

    totalTradesElement.textContent = totalTrades;

    totalPnLElement.textContent = formatMoney(totalProfit);

    winRateElement.textContent = `${winRate.toFixed(1)}%`;

    winningTradesElement.textContent = winningTrades;

    // ADVANCED ANALYTICS

const losingTrades = completedTrades.filter(
    trade => Number(trade.result) < 0
);

const averageProfit = winningTrades > 0
    ? completedTrades
        .filter(trade => Number(trade.result) > 0)
        .reduce((sum, trade) => sum + Number(trade.result), 0) / winningTrades
    : 0;

const averageLoss = losingTrades.length > 0
    ? losingTrades.reduce(
        (sum, trade) => sum + Number(trade.result), 0
    ) / losingTrades.length
    : 0;

document.getElementById("analyticsWins").textContent = winningTrades;

document.getElementById("analyticsLosses").textContent = losingTrades.length;

document.getElementById("averageProfit").textContent =
    formatMoney(averageProfit);

document.getElementById("averageLoss").textContent =
    formatMoney(averageLoss);

    // FIND BEST-PERFORMING STRATEGY

const strategyResults = {};

completedTrades.forEach(trade => {
    const strategy = trade.strategy || "Unspecified";

    if (!strategyResults[strategy]) {
        strategyResults[strategy] = 0;
    }

    strategyResults[strategy] += Number(trade.result);
});

let bestStrategy = "N/A";
let bestStrategyProfit = -Infinity;

Object.entries(strategyResults).forEach(([strategy, profit]) => {
    if (profit > bestStrategyProfit) {
        bestStrategyProfit = profit;
        bestStrategy = strategy;
    }
});

document.getElementById("bestStrategy").textContent =
    bestStrategy;

    totalPnLElement.classList.remove("profit", "loss");

    if (totalProfit > 0) {
        totalPnLElement.classList.add("profit");
    } else if (totalProfit < 0) {
        totalPnLElement.classList.add("loss");
    }

    renderTradeHistory();
    updatePerformanceChart();
}


// ========================================
// DISPLAY TRADE HISTORY
// ========================================

function renderTradeHistory() {
    tradeTableBody.replaceChildren();

    if (trades.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.className = "empty-state";
        cell.textContent = "No trades recorded yet.";

        row.appendChild(cell);
        tradeTableBody.appendChild(row);

        return;
    }

    const sortedTrades = [...trades].sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
    });

    sortedTrades.forEach(trade => {
        const row = document.createElement("tr");

        const dateCell = document.createElement("td");
        const marketCell = document.createElement("td");
        const assetCell = document.createElement("td");
        const strategyCell = document.createElement("td");
        const resultCell = document.createElement("td");
        const actionCell = document.createElement("td");

        dateCell.textContent = trade.date;
        marketCell.textContent = trade.market;
        assetCell.textContent = trade.asset;
        strategyCell.textContent = trade.strategy || "—";

        const result = Number(trade.result);

        resultCell.textContent = formatMoney(result);

        if (result > 0) {
            resultCell.className = "profit";
        } else if (result < 0) {
            resultCell.className = "loss";
        } else {
            resultCell.className = "neutral";
        }
        const editButton = document.createElement("button");

        editButton.textContent = "Edit";
        editButton.className = "edit-btn";
        editButton.type = "button";

        editButton.addEventListener("click", () => {
            editTrade(trade.id);
        });

        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";
        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
            deleteTrade(trade.id);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);
    

        row.append(
            dateCell,
            marketCell,
            assetCell,
            strategyCell,
            resultCell,
            actionCell
        );

        tradeTableBody.appendChild(row);
    });
}


// ========================================
// ADD A NEW TRADE
// ========================================

tradeForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const market = document.getElementById("market").value;

    const asset = document.getElementById("asset")
        .value.trim().toUpperCase();

    const date = document.getElementById("tradeDate").value;

    const direction = document.getElementById("direction").value;

    const resultInput = document.getElementById("result").value;

    const strategy = document.getElementById("strategy")
        .value.trim();

    const notes = document.getElementById("notes").value.trim();

    // FORM VALIDATION

if (!asset || !date || resultInput.trim() === "") {
    alert("Please complete all required fields.");
    return;
}

// Validate asset name
if (asset.length > 30) {
    alert("Asset name cannot exceed 30 characters.");
    return;
}

// Validate trade date
const selectedDate = new Date(date + "T00:00:00");
const today = new Date();
today.setHours(0, 0, 0, 0);

if (isNaN(selectedDate.getTime())) {
    alert("Please enter a valid trade date.");
    return;
}

if (selectedDate > today) {
    alert("Trade date cannot be in the future.");
    return;
}

// Validate numerical result
const result = Number(resultInput);

if (!Number.isFinite(result)) {
    alert("Please enter a valid numerical result.");
    return;
}

    const previousTrades = [...trades];
    const wasEditing = editingTradeId !== null;

    if (wasEditing) {
        const index = trades.findIndex(
            item => item.id === editingTradeId
        );

        if (index === -1) {
            alert("Trade not found.");
            editingTradeId = null;
            tradeSubmitButton.textContent = "Save Trade";
            return;
        }

        trades[index] = {
            ...trades[index],
            market,
            asset,
            date,
            direction,
            result,
            strategy,
            notes
        };
    } else {
        const trade = {
            id: typeof crypto !== "undefined" &&
                typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random()}`,
            market,
            asset,
            date,
            direction,
            result,
            strategy,
            notes
        };

        trades.push(trade);
    }

    if (!saveTrades()) {
        trades = previousTrades;
        return;
    }

    editingTradeId = null;
    tradeSubmitButton.textContent = "Save Trade";

    tradeForm.reset();

    // Restore today's date after resetting the form.
    document.getElementById("tradeDate").value =
        new Date().toLocaleDateString("en-CA");

    updateDashboard();

    alert(
        wasEditing
            ? "Trade updated successfully!"
            : "Trade saved successfully!"
    );

    document.getElementById("trade-history")
        .scrollIntoView({ behavior: "smooth" });
});


// ========================================
// DELETE A TRADE
// ========================================

function deleteTrade(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this trade?"
    );

    if (!confirmed) {
        return;
    }

    const previousTrades = trades;

    trades = trades.filter(trade => trade.id !== id);

    if (!saveTrades()) {
        trades = previousTrades;
        return;
    }

    updateDashboard();
}
// Edit an existing trade
function editTrade(id) {
    const trade = trades.find(item => item.id === id);

    if (!trade) {
        alert("Trade not found.");
        return;
    }

    editingTradeId = id;
    tradeSubmitButton.textContent = "Update Trade";

    document.getElementById("market").value = trade.market;
    document.getElementById("asset").value = trade.asset;
    document.getElementById("tradeDate").value = trade.date;
    document.getElementById("direction").value = trade.direction;
    document.getElementById("result").value = trade.result;
    document.getElementById("strategy").value = trade.strategy || "";
    document.getElementById("notes").value = trade.notes || "";

    document.getElementById("trade-form").scrollIntoView({
        behavior: "smooth"
    });

    alert("Trade details loaded. Edit the fields, then save your changes.");
}

// ========================================
// PERFORMANCE CHART
// ========================================

function updatePerformanceChart() {
    const canvas = document.getElementById("performanceChart");

    if (!canvas || typeof Chart === "undefined") {
        return;
    }

    const sortedTrades = [...trades].sort((a, b) => {
        return new Date(a.date) - new Date(b.date);
    });

    let cumulativeResult = 0;

    const labels = [];
    const results = [];

    sortedTrades.forEach(trade => {
        cumulativeResult += Number(trade.result);

        labels.push(trade.date);

        results.push(
            Number(cumulativeResult.toFixed(2))
        );
    });

    if (performanceChart) {
        performanceChart.destroy();
    }

    performanceChart = new Chart(canvas, {
        type: "line",

        data: {
            labels,

            datasets: [{
                label: "Cumulative Result (₦)",

                data: results,

                borderColor: "#22c55e",
                backgroundColor: "rgba(34, 197, 94, 0.12)",

                fill: true,

                tension: 0.3,

                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: "#cbd5e1"
                    }
                }
            },

            scales: {
                x: {
                    ticks: {
                        color: "#94a3b8"
                    },

                    grid: {
                        color: "rgba(148, 163, 184, 0.08)"
                    }
                },

                y: {
                    ticks: {
                        color: "#94a3b8",

                        callback: value => {
                            return "₦" + value;
                        }
                    },

                    grid: {
                        color: "rgba(148, 163, 184, 0.12)"
                    }
                }
            }
        }
    });
}


// ========================================
// INITIALIZE APPLICATION
// ========================================

document.getElementById("tradeDate").value =
    new Date().toLocaleDateString("en-CA");

updateDashboard();

// EXPORT TRADES TO CSV

function exportTrades() {
    if (trades.length === 0) {
        alert("There are no trades to export.");
        return;
    }

    const headers = [
        "Date",
        "Market",
        "Asset",
        "Direction",
        "Strategy",
        "Result",
        "Notes"
    ];

    const rows = trades.map(trade => [
        trade.date,
        trade.market,
        trade.asset,
        trade.direction,
        trade.strategy,
        trade.result,
        trade.notes
    ]);

    const escapeCSV = value => {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    };

    const csvContent = [
        headers,
        ...rows
    ].map(row =>
        row.map(escapeCSV).join(",")
    ).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "TradeJournal_Backup.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    alert("Your trades have been exported successfully!");
}

// EXPORT BUTTON EVENT
document.getElementById("exportBtn")
    ?.addEventListener("click", exportTrades);

    // RISK MANAGEMENT CALCULATOR

document.getElementById("calculateRiskBtn")
    .addEventListener("click", function () {

        const balance = Number(
            document.getElementById("accountBalance").value
        );

        const riskPercentage = Number(
            document.getElementById("riskPercentage").value
        );

        const reward = Number(
            document.getElementById("potentialReward").value
        );

        const results = document.getElementById("riskResults");

        if (
            balance <= 0 ||
            riskPercentage <= 0 ||
            riskPercentage > 100 ||
            reward < 0 ||
            document.getElementById("accountBalance").value === "" ||
            document.getElementById("riskPercentage").value === "" ||
            document.getElementById("potentialReward").value === ""
        ) {
            results.textContent = "Please enter valid positive values. Risk percentage must not exceed 100%.";
            return;
        }

        const riskAmount = balance * (riskPercentage / 100);
        const riskRewardRatio = reward / riskAmount;

        results.innerHTML = `
            <h3>Calculation Results</h3>
            <p>Simulated Risk Amount: ₦${riskAmount.toFixed(2)}</p>
            <p>Potential Reward: ₦${reward.toFixed(2)}</p>
            <p>Risk-to-Reward Ratio: 1:${riskRewardRatio.toFixed(2)}</p>
        `;
    });

    // =================================
// TRADING PSYCHOLOGY REFLECTIONS
// =================================

const REFLECTION_KEY = "tradeJournalReflections";

function getReflections() {
    try {
        return JSON.parse(
            localStorage.getItem(REFLECTION_KEY)
        ) || [];
    } catch {
        return [];
    }
}

function renderReflections() {
    const history = document.getElementById("reflectionHistory");

    if (!history) return;

    const reflections = getReflections();

    history.innerHTML = "";

    if (reflections.length === 0) {
        history.textContent = "No reflections saved yet.";
        return;
    }

    reflections.forEach(reflection => {
        const card = document.createElement("div");
        card.className = "reflection-card";

        const title = document.createElement("h4");
        title.textContent = reflection.date;

        const details = document.createElement("p");
        details.textContent =
            `Before: ${reflection.emotionBefore} | ` +
            `After: ${reflection.emotionAfter} | ` +
            `Followed plan: ${reflection.followedPlan}`;

        const lesson = document.createElement("p");
        lesson.textContent = `Lesson learned: ${reflection.lessonLearned}`;

        card.append(title, details, lesson);
        history.appendChild(card);
    });
}

document.getElementById("saveReflectionBtn")
    ?.addEventListener("click", () => {

        const emotionBefore =
            document.getElementById("emotionBefore").value;

        const emotionAfter =
            document.getElementById("emotionAfter").value;

        const followedPlan =
            document.getElementById("followedPlan").value;

        const lessonLearned =
            document.getElementById("lessonLearned").value.trim();

        if (
            !emotionBefore ||
            !emotionAfter ||
            !followedPlan ||
            !lessonLearned
        ) {
            alert("Please complete all reflection fields.");
            return;
        }

        const reflections = getReflections();

        reflections.unshift({
            date: new Date().toLocaleDateString(),
            emotionBefore,
            emotionAfter,
            followedPlan,
            lessonLearned
        });

        try {
            localStorage.setItem(
                REFLECTION_KEY,
                JSON.stringify(reflections)
            );

            renderReflections();

            alert("Reflection saved successfully!");

            document.getElementById("emotionBefore").value = "";
            document.getElementById("emotionAfter").value = "";
            document.getElementById("followedPlan").value = "";
            document.getElementById("lessonLearned").value = "";

        } catch {
            alert("Could not save reflection. Please try again.");
        }
    });

renderReflections();s