import { useState } from "react";
import { captureException } from "@crashlens/sdk-browser";
import BrokenPrice from "./BrokenPrice.tsx";
import ErrorBoundary from "./ErrorBoundary.tsx";

type Cart = { items?: { name: string }[] };

const saveKey = (form: FormData) => {
  localStorage.setItem("crashlens.key", String(form.get("key")).trim());
  location.reload();
};

function App({ activeKey }: { activeKey: string | null }) {
  const [showPrice, setShowPrice] = useState(false);

  const readEmptyCart = () => {
    const cart: Cart = {};
    console.log("Opening cart", cart);
    alert(cart.items!.length);
  };

  const checkout = async () => {
    const response = await fetch("/api/checkout", { method: "POST" });
    console.warn("Checkout answered", response.status);
    throw new Error(`Checkout failed with status ${response.status}`);
  };

  const applyCoupon = () => {
    try {
      JSON.parse("{ broken coupon");
    } catch (error) {
      captureException(error);
    }
  };

  return (
    <main>
      <h1>Demo shop</h1>
      <p>Every button below breaks on purpose.</p>

      <form action={saveKey}>
        <label>
          Project key
          <input name="key" defaultValue={activeKey ?? ""} placeholder="pk_…" required />
        </label>
        <button>Use key</button>
      </form>
      <p>{activeKey ? "Errors are sent to Crashlens." : "Paste a key from the dashboard to start sending."}</p>

      <div className="actions">
        <button onClick={readEmptyCart}>Open cart</button>
        <button onClick={() => void checkout()}>Check out</button>
        <button onClick={applyCoupon}>Apply coupon</button>
        <button onClick={() => setShowPrice(true)}>Show price</button>
      </div>

      <ErrorBoundary onReset={() => setShowPrice(false)}>{showPrice && <BrokenPrice />}</ErrorBoundary>
    </main>
  );
}

export default App;
