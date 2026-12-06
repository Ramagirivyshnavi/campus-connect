package college_event_platform.security;

import college_event_platform.entity.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;
    private final byte[] secretKeyBytes;
    private final long expirationMs;

    public JwtService(
            ObjectMapper objectMapper,
            @Value("${app.jwt.secret:}") String configuredSecret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs) {

        this.objectMapper = objectMapper;
        this.expirationMs = expirationMs;

        if (configuredSecret == null || configuredSecret.isBlank()) {
            byte[] randomKey = new byte[32];
            new SecureRandom().nextBytes(randomKey);
            this.secretKeyBytes = randomKey;
            log.warn("app.jwt.secret is not configured; using an ephemeral signing key for this run.");
        } else {
            byte[] raw = configuredSecret.getBytes(StandardCharsets.UTF_8);
            if (raw.length < 32) {
                this.secretKeyBytes = sha256(raw);
            } else {
                this.secretKeyBytes = raw;
            }
        }
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(expirationMs);

        Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("jti", UUID.randomUUID().toString());
        payload.put("sub", user.getEmail());
        payload.put("userId", user.getId());
        payload.put("role", user.getRole());
        payload.put("collegeId", user.getCollege() != null ? user.getCollege().getId() : null);
        payload.put("iat", now.getEpochSecond());
        payload.put("exp", expiresAt.getEpochSecond());

        String encodedHeader = encodeJson(header);
        String encodedPayload = encodeJson(payload);
        String signingInput = encodedHeader + "." + encodedPayload;
        String signature = sign(signingInput);

        return signingInput + "." + signature;
    }

    public Optional<JwtClaims> parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return Optional.empty();
        }

        String signingInput = parts[0] + "." + parts[1];
        String expectedSignature = sign(signingInput);
        if (!MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                parts[2].getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }

        try {
            byte[] payloadBytes = URL_DECODER.decode(parts[1]);
            Map<String, Object> claims = objectMapper.readValue(
                    new String(payloadBytes, StandardCharsets.UTF_8),
                    new TypeReference<Map<String, Object>>() {});

            Object expRaw = claims.get("exp");
            Object userIdRaw = claims.get("userId");
            if (expRaw == null || userIdRaw == null) {
                return Optional.empty();
            }

            long expSeconds = ((Number) expRaw).longValue();
            Instant expiresAt = Instant.ofEpochSecond(expSeconds);
            if (expiresAt.isBefore(Instant.now())) {
                return Optional.empty();
            }

            long userId = ((Number) userIdRaw).longValue();
            String jti = claims.get("jti") != null ? claims.get("jti").toString() : "";
            String email = claims.get("sub") != null ? claims.get("sub").toString() : "";
            String role = claims.get("role") != null ? claims.get("role").toString() : "STUDENT";

            return Optional.of(new JwtClaims(jti, userId, email, role, expiresAt));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    private String encodeJson(Map<String, Object> map) {
        String json = objectMapper.writeValueAsString(map);
        return URL_ENCODER.encodeToString(json.getBytes(StandardCharsets.UTF_8));
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secretKeyBytes, HMAC_ALGORITHM));
            byte[] signatureBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return URL_ENCODER.encodeToString(signatureBytes);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to sign JWT token.", ex);
        }
    }

    private byte[] sha256(byte[] input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable.", ex);
        }
    }

    public record JwtClaims(String jti, Long userId, String email, String role, Instant expiresAt) {
    }
}
