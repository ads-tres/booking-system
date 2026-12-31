import { unstable_rethrow } from "next/navigation";

// Runs a server action from the browser. If it can't be reached (no internet), returns
// `fallback` instead of throwing, which would replace the page and lose what was typed.
export async function orElse<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch (error) {
    // redirect() and notFound() also work by throwing; let Next.js handle those.
    unstable_rethrow(error);
    return fallback;
  }
}
