package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.CreateProjetRequest;
import tn.devtec.stages.dto.ProjetResponse;
import tn.devtec.stages.dto.TacheRequest;
import tn.devtec.stages.dto.UpdateProjetRequest;
import tn.devtec.stages.entity.StatutTache;
import tn.devtec.stages.service.MentorProjetService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/mentor")
@RequiredArgsConstructor
public class MentorProjetController {

    private final MentorProjetService mentorProjetService;

    public record UpdateStatutRequest(@NotNull StatutTache statut) {}
    public record UpdateDateLimiteRequest(@NotNull LocalDate dateLimiteCandidature) {}
    public record CreateCompetenceRequest(@NotBlank(message = "Le nom de la compétence est obligatoire.") String libelle) {}

    @GetMapping("/projets")
    public ResponseEntity<List<ProjetResponse>> listMyProjets(Authentication auth) {
        return ResponseEntity.ok(mentorProjetService.listMyProjets(auth.getName()));
    }

    @PostMapping("/competences")
    public ResponseEntity<MentorProjetService.CompetenceItem> createCompetence(
            @Valid @RequestBody CreateCompetenceRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(mentorProjetService.createOrGetCompetence(request.libelle()));
    }

    @PostMapping("/projets")
    public ResponseEntity<ProjetResponse> createProjet(
            Authentication auth,
            @Valid @RequestBody CreateProjetRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(mentorProjetService.createProjet(auth.getName(), request));
    }

    @PutMapping("/projets/{id}")
    public ResponseEntity<ProjetResponse> updateProjet(
            Authentication auth,
            @PathVariable Long id,
            @Valid @RequestBody UpdateProjetRequest request
    ) {
        return ResponseEntity.ok(mentorProjetService.updateProjet(auth.getName(), id, request));
    }

    @PatchMapping("/projets/{id}/date-limite")
    public ResponseEntity<ProjetResponse> updateDateLimite(
            Authentication auth,
            @PathVariable Long id,
            @Valid @RequestBody UpdateDateLimiteRequest request
    ) {
        return ResponseEntity.ok(
                mentorProjetService.updateDateLimite(auth.getName(), id, request.dateLimiteCandidature())
        );
    }

    @DeleteMapping("/projets/{id}")
    public ResponseEntity<Void> deleteProjet(Authentication auth, @PathVariable Long id) {
        mentorProjetService.deleteProjet(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/taches/catalogue")
    public ResponseEntity<List<String>> listTacheCatalogue() {
        return ResponseEntity.ok(mentorProjetService.listTacheCatalogue());
    }

    @PostMapping("/projets/{projetId}/taches")
    public ResponseEntity<ProjetResponse> addTache(
            Authentication auth,
            @PathVariable Long projetId,
            @Valid @RequestBody TacheRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(mentorProjetService.addTache(auth.getName(), projetId, request));
    }

    @PatchMapping("/taches/{tacheId}/statut")
    public ResponseEntity<ProjetResponse> updateTacheStatut(
            Authentication auth,
            @PathVariable Long tacheId,
            @Valid @RequestBody UpdateStatutRequest request
    ) {
        return ResponseEntity.ok(mentorProjetService.updateTacheStatut(auth.getName(), tacheId, request.statut()));
    }

    @DeleteMapping("/taches/{tacheId}")
    public ResponseEntity<ProjetResponse> deleteTache(Authentication auth, @PathVariable Long tacheId) {
        return ResponseEntity.ok(mentorProjetService.deleteTache(auth.getName(), tacheId));
    }
}
