package tn.devtec.stages.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import tn.devtec.stages.dto.CreateCompteRequest;
import tn.devtec.stages.entity.Compte;
import tn.devtec.stages.entity.Mentor;
import tn.devtec.stages.entity.Role;
import tn.devtec.stages.repository.AgentRHRepository;
import tn.devtec.stages.repository.CompteRepository;
import tn.devtec.stages.repository.MentorRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminCompteServiceTest {

    @Mock private CompteRepository compteRepository;
    @Mock private AgentRHRepository agentRHRepository;
    @Mock private MentorRepository mentorRepository;
    @Mock private ProjetStageRepository projetStageRepository;
    @Mock private PasswordEncoder passwordEncoder;

    @InjectMocks
    private AdminCompteService adminCompteService;

    @Test
    void shouldRejectDuplicateEmailWhenCreatingCompte() {
        CreateCompteRequest req = new CreateCompteRequest(
                "rh_new", "Secure123", Role.RH,
                "Ben Ali", "Sonia", "sonia.rh@devtec.tn",
                "22334455", "Sfax", null
        );

        when(compteRepository.existsByLoginIgnoreCase("rh_new")).thenReturn(false);
        when(agentRHRepository.existsByEmailIgnoreCase("sonia.rh@devtec.tn")).thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> adminCompteService.createCompte(req)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void shouldRejectDuplicateLoginWhenCreatingCompte() {
        CreateCompteRequest req = new CreateCompteRequest(
                "mentor1", "Secure123", Role.MENTOR,
                "Trabelsi", "Karim", "nouveau@devtec.tn",
                "55667788", "Sfax", "Full-Stack"
        );

        when(compteRepository.existsByLoginIgnoreCase("mentor1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> adminCompteService.createCompte(req)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void shouldRejectAllZerosPhoneNumber() {
        CreateCompteRequest req = new CreateCompteRequest(
                "rh_test", "Secure123", Role.RH,
                "Trabelsi", "Nour", "nour@devtec.tn",
                "00000000", "Sfax", null
        );

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> adminCompteService.createCompte(req)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void shouldBlockDeletingMentorWithSupervisedProjects() {
        Compte compte = Compte.builder().id(3L).login("mentor1").role(Role.MENTOR).actif(true).build();
        Mentor mentor = Mentor.builder().id(1L).nom("Trabelsi").prenom("Karim").compte(compte).build();

        when(compteRepository.findById(3L)).thenReturn(Optional.of(compte));
        when(mentorRepository.findByCompteId(3L)).thenReturn(Optional.of(mentor));
        when(projetStageRepository.countByMentorId(1L)).thenReturn(2L);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> adminCompteService.deleteCompte(3L)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }
}
