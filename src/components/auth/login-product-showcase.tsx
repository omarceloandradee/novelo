import Image from "next/image";

import styles from "./login-product-showcase.module.css";

export function LoginProductShowcase() {
  return (
    <aside className={styles.showcase} aria-label="Novelo">
      <header className={styles.brand}>
        <Image
          src="/novelo-logo-sidebar.svg"
          alt="Novelo"
          width={2000}
          height={458}
          loading="eager"
          draggable={false}
          className={`novelo-brand ${styles.brandLogo}`}
        />
      </header>
      <div className={styles.composition}>
        <div className={styles.hero}>
          <Image
            src="/branding/login-analytics-illustration.webp"
            alt="Profissional analisando gráficos de desempenho em um notebook"
            width={1446}
            height={1087}
            unoptimized
            draggable={false}
            className={styles.illustration}
          />
          <p className={styles.statement}>
            Relatórios que transformam dados em decisões.
          </p>
        </div>
      </div>
    </aside>
  );
}
