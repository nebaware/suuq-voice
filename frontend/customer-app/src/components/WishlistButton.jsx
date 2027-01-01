import { useState, useEffect } from "react";
import { useApp } from "../store.jsx";

export function WishlistButton({ productId, size = "normal" }) {
  const { t, notify } = useApp();
  const [isInWishlist, setIsInWishlist] = useState(false);

  useEffect(() => {
    // Check if product is in wishlist on component mount
    const wishlist = JSON.parse(localStorage.getItem("suuq_wishlist") || "[]");
    setIsInWishlist(wishlist.includes(productId));
  }, [productId]);

  const toggleWishlist = () => {
    const wishlist = JSON.parse(localStorage.getItem("suuq_wishlist") || "[]");
    
    if (isInWishlist) {
      // Remove from wishlist
      const newWishlist = wishlist.filter(id => id !== productId);
      localStorage.setItem("suuq_wishlist", JSON.stringify(newWishlist));
      setIsInWishlist(false);
      notify(t("removedFromWishlist"));
    } else {
      // Add to wishlist
      const newWishlist = [...wishlist, productId];
      localStorage.setItem("suuq_wishlist", JSON.stringify(newWishlist));
      setIsInWishlist(true);
      notify(t("addedToWishlist"));
    }
  };

  const buttonStyle = size === "small" 
    ? { 
        background: 'none', 
        border: 'none', 
        cursor: 'pointer', 
        fontSize: '1.2rem',
        padding: '4px'
      }
    : {
        background: isInWishlist ? '#fef3c7' : '#f3f4f6',
        border: '1px solid #d1d5db',
        borderRadius: '8px',
        cursor: 'pointer',
        padding: '8px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '0.9rem'
      };

  return (
    <button onClick={toggleWishlist} style={buttonStyle} title={isInWishlist ? t("removeFromWishlist") : t("addToWishlist")}>
      {isInWishlist ? '❤️' : '🤍'}
      {size !== "small" && (isInWishlist ? t("inWishlist") : t("addToWishlist"))}
    </button>
  );
}