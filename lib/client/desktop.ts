/**
 * Verdadeiro no programa de Windows (`npm run build:desktop`): o site vai dentro do
 * executavel, sem servidor. As frases sao as do pacote e nada sai do computador.
 */
export const IS_DESKTOP = process.env.NEXT_PUBLIC_DESKTOP === "1";
