package tn.devtec.stages.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tn.devtec.stages.dto.RhMentorResponse;
import tn.devtec.stages.dto.UpdateMentorProfileRequest;
import tn.devtec.stages.service.RhMentorService;

import java.util.List;

@RestController
@RequestMapping("/api/rh/mentors")
@RequiredArgsConstructor
public class RhMentorController {

    private final RhMentorService rhMentorService;

    @GetMapping
    public ResponseEntity<List<RhMentorResponse>> listMentors() {
        return ResponseEntity.ok(rhMentorService.listMentors());
    }

    @PutMapping("/{id}")
    public ResponseEntity<RhMentorResponse> updateMentorProfile(
            @PathVariable Long id,
            @Valid @RequestBody UpdateMentorProfileRequest request
    ) {
        return ResponseEntity.ok(rhMentorService.updateMentorProfile(id, request));
    }
}
