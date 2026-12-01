package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.AuthResponse;
import tn.devtec.stages.dto.LoginRequest;
import tn.devtec.stages.entity.Compte;
import tn.devtec.stages.repository.CompteRepository;
import tn.devtec.stages.security.JwtService;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final CompteRepository compteRepository;
    private final JwtService jwtService;

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.login(), request.mdp())
            );
        } catch (DisabledException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Ce compte est désactivé."));
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Login ou mot de passe incorrect."));
        }

        Compte compte = compteRepository.findByLogin(request.login())
                .orElseThrow();

        String token = jwtService.generateToken(compte);
        return ResponseEntity.ok(new AuthResponse(token, compte.getLogin(), compte.getRole()));
    }
}