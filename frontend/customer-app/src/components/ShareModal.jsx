import { useState } from "react";
import styles from "./ShareModal.module.css";

export function ShareModal({ product, onClose, t, lang }) {
  const [copied, setCopied] = useState(false);
  
  const shareUrl = window.location.href;
  const shareText = `${product.title} - ${t("price")}: ${product.price} ${t("birr")} (${product.marketName || product.market})`;
  
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareOnFacebook = () => {
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "width=600,height=400");
  };

  const shareOnTwitter = () => {
    const url = `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "width=600,height=400");
  };

  const shareOnTelegram = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "width=600,height=400");
  };

  const shareViaWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
    window.open(url, "_blank", "width=600,height=400");
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>📤 {t("shareProduct")}</h2>
          <button className={styles.closeBtn} onClick={onClose}>×</button>
        </div>
        
        <div className={styles.productPreview}>
          <div className={styles.productTitle}>{product.title}</div>
          <div className={styles.productDetails}>
            <span className={styles.productPrice}>{product.price} {t("birr")}</span>
            <span className={styles.productMarket}>{product.marketName || product.market}</span>
            {product.remaining !== null && product.remaining !== undefined && (
              <span className={styles.productStock}>
                {product.remaining} {product.unit} {t("left")}
              </span>
            )}
          </div>
        </div>

        <div className={styles.linkSection}>
          <div className={styles.linkLabel}>{t("productLink")}:</div>
          <div className={styles.linkContainer}>
            <input
              type="text"
              value={shareUrl}
              readOnly
              className={styles.linkInput}
            />
            <button
              onClick={copyLink}
              className={styles.copyBtn}
            >
              {copied ? "✓" : "📋"}
            </button>
          </div>
          {copied && (
            <div className={styles.copiedMessage}>{t("copied")}!</div>
          )}
        </div>

        <div className={styles.shareMethods}>
          <div className={styles.shareLabel}>{t("shareVia")}:</div>
          <div className={styles.shareButtons}>
            <button
              onClick={shareOnFacebook}
              className={`${styles.shareBtn} ${styles.facebook}`}
              title="Facebook"
            >
              f
            </button>
            <button
              onClick={shareOnTwitter}
              className={`${styles.shareBtn} ${styles.twitter}`}
              title="Twitter"
            >
              𝕏
            </button>
            <button
              onClick={shareViaWhatsApp}
              className={`${styles.shareBtn} ${styles.whatsapp}`}
              title="WhatsApp"
            >
              wa
            </button>
            <button
              onClick={shareOnTelegram}
              className={`${styles.shareBtn} ${styles.telegram}`}
              title="Telegram"
            >
              tg
            </button>
          </div>
        </div>

        <div className={styles.footer}>
          <button onClick={onClose} className={styles.closeButton}>
            {t("close")}
          </button>
        </div>
      </div>
    </div>
  );
}