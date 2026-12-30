const prices: Record<string, { amount: number }> = {};

function BrokenPrice() {
  return <p>Price: {prices.shirt!.amount.toFixed(2)}</p>;
}

export default BrokenPrice;
