// Hypothetical cash-paid quote worksheet; not a borrower document or lender offer.
const transactionItems = [
  { label: 'Origination charge', amount: 1200 },
  { label: 'Discount points', amount: 1750 },
  { label: 'Appraisal', amount: 600 },
  { label: 'Title / settlement', amount: 1200 },
  { label: 'Recording charge', amount: 150 },
];
const separateCashItems = [
  { label: 'New escrow deposit', amount: 2400 },
  { label: 'Prepaid insurance', amount: 600 },
  { label: 'Prepaid daily interest', amount: 450 },
];
const transactionSubtotal = transactionItems.reduce((sum, item) => sum + item.amount, 0);
const lenderCredit = 1400;
const netCosts = transactionSubtotal - lenderCredit;
const separateCash = separateCashItems.reduce((sum, item) => sum + item.amount, 0);

export const refinanceFeeWorksheet = {
  transactionItems, separateCashItems, transactionSubtotal, lenderCredit, netCosts, separateCash,
  cashToClose: netCosts + separateCash,
  laterEscrowRefund: 1800,
};
