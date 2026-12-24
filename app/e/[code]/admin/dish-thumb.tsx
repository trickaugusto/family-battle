import styles from "./admin.module.css";

/**
 * Miniatura da foto do prato no painel do organizador. Com foto, abre a imagem
 * inteira numa aba nova pra conferir; sem foto, uma caixa tracejada "sem foto".
 */
export function DishThumb({ url, alt }: { url: string | null; alt: string }) {
  if (!url) {
    return (
      <span className={styles.tastingPhotoEmpty} aria-hidden="true">
        sem foto
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className={styles.dishThumbLink}>
      <img className={styles.tastingPhoto} src={url} alt={alt} />
    </a>
  );
}
