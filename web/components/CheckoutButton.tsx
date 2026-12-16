"use client";

import { useState } from "react";

interface CheckoutButtonProps {
  plan: "pro" | "enterprise";
  className?: string;
  children: React.ReactNode;
}

export default function CheckoutButton({ plan, className, children }: CheckoutButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || "Unable to start checkout session.");
      }
    } catch {
      alert("Failed to connect to checkout service.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleCheckout}
      disabled={loading}
      className={className}
    >
      {loading ? "Redirecting to Stripe..." : children}
    </button>
  );
}
