package sn.gouv.mfptsp.socle.security;

/** Contexte de requête thread-local rempli par {@link ClientContextFilter}. */
public final class ClientContextHolder {

    private static final ThreadLocal<ClientContext> HOLDER = new ThreadLocal<>();

    private ClientContextHolder() {}

    public static ClientContext current() {
        ClientContext ctx = HOLDER.get();
        return ctx != null ? ctx : ClientContext.ANONYMOUS;
    }

    public static void set(ClientContext context) {
        HOLDER.set(context);
    }

    public static void clear() {
        HOLDER.remove();
    }
}
