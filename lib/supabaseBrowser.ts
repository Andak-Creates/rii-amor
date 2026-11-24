import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "";

// Crash-proof client for browser: only instantiates if a valid URL is present
export const supabase =
  supabaseUrl && supabaseUrl.startsWith("http")
    ? createClient(supabaseUrl, supabaseAnonKey, {
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      })
    : ({
        channel: () => ({
          on: () => ({
            on: () => ({
              subscribe: () => ({}),
            }),
            subscribe: () => ({}),
          }),
          subscribe: () => ({}),
        }),
        removeChannel: () => {},
      } as unknown as ReturnType<typeof createClient>);
