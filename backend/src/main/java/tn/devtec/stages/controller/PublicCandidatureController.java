package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.CandidatureResponse;
import tn.devtec.stages.dto.CreateCandidatureRequest;
import tn.devtec.stages.service.CandidatureService;

@RestController
@RequestMapping("/api/public/candidatures")
@RequiredArgsConstructor
public class PublicCandidatureController {

    private final CandidatureService candidatureService;

    @PostMapping
    public ResponseEntity<CandidatureResponse> postuler(@Valid @RequestBody CreateCandidatureRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(candidatureService.postuler(request));
    }
}