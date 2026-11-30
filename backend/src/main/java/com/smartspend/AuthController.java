package com.smartspend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class AuthController {
    record Registration(@NotBlank @Size(max=100) String fullName, @NotBlank @Email @Size(max=254) String email,
                        @NotBlank @Size(min=8,max=72) String password, @NotBlank @Size(max=72) String confirmPassword) {}
    record Login(@NotBlank @Email @Size(max=254) String email, @NotBlank @Size(max=72) String password) {}
    record ProfileInput(@NotBlank @Size(max=100) String fullName) {}
    record Profile(long id, String fullName, String email) {}
    record Session(String token, Profile user) {}

    private final Accounts accounts;
    AuthController(Accounts accounts) { this.accounts = accounts; }

    @GetMapping("/health") Map<String, String> health() { return Map.of("status", "up"); }
    @PostMapping("/auth/register") @ResponseStatus(HttpStatus.CREATED)
    Session register(@Valid @RequestBody Registration input) { return accounts.register(input); }
    @PostMapping("/auth/login") Session login(@Valid @RequestBody Login input) { return accounts.login(input); }
    @GetMapping("/auth/me") Profile me(@AuthenticationPrincipal Jwt jwt) { return accounts.profile(id(jwt)); }

    @PutMapping("/auth/me")
    Profile update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileInput input) {
        return accounts.rename(id(jwt), input.fullName());
    }

    static long id(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }
}

@Service
class Accounts {
    private static final List<String> DEFAULTS = List.of("Rent", "Food", "Groceries", "Transportation", "Education",
        "Shopping", "Entertainment", "Recharge and Subscriptions", "Healthcare", "Personal Care", "Other");
    private final Store store;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder tokens;
    private final String dummyHash;

    Accounts(Store store, BCryptPasswordEncoder passwords, JwtEncoder tokens) {
        this.store = store;
        this.passwords = passwords;
        this.tokens = tokens;
        dummyHash = passwords.encode("unregistered-account");
    }

    @Transactional AuthController.Session register(AuthController.Registration input) {
        if (!input.password().equals(input.confirmPassword())) throw ApiError.invalid("Passwords must match.");
        checkPasswordBytes(input.password());
        Account account = new Account();
        account.fullName = input.fullName().strip();
        account.email = input.email().toLowerCase(Locale.ROOT);
        account.password = passwords.encode(input.password());
        store.add(account);
        for (String name : DEFAULTS) {
            Category category = new Category();
            category.userId = account.id;
            category.name = name;
            category.isDefault = true;
            category.isWant = name.equals("Shopping") || name.equals("Entertainment");
            store.add(category);
        }
        return session(account);
    }

    @Transactional(readOnly=true) AuthController.Session login(AuthController.Login input) {
        checkPasswordBytes(input.password());
        var account = store.first(Account.class, "r.email=?1", input.email().toLowerCase(Locale.ROOT)).orElse(null);
        boolean matches = passwords.matches(input.password(), account == null ? dummyHash : account.password);
        if (!matches || account == null) throw new ApiError(HttpStatus.UNAUTHORIZED, "Email or password is incorrect.");
        return session(account);
    }

    AuthController.Profile profile(long id) {
        return profile(store.first(Account.class, "r.id=?1", id).orElseThrow(ApiError::missing));
    }

    @Transactional AuthController.Profile rename(long id, String name) {
        var account = store.first(Account.class, "r.id=?1", id).orElseThrow(ApiError::missing);
        store.lock(account);
        account.fullName = name.strip();
        return profile(account);
    }

    private AuthController.Profile profile(Account account) {
        return new AuthController.Profile(account.id, account.fullName, account.email);
    }

    private AuthController.Session session(Account account) {
        return new AuthController.Session(Security.token(tokens, account.id), profile(account));
    }

    private void checkPasswordBytes(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw ApiError.invalid("Password exceeds 72 UTF-8 bytes.");
    }
}
