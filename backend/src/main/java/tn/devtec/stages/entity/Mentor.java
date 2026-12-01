package tn.devtec.stages.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "mentor")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Mentor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nom;

    @Column(nullable = false)
    private String prenom;

    @Column(nullable = false)
    private String specialite;

    @Column(nullable = false, unique = true)
    private String email;

    private String telephone;

    private String adresse;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compte_id", nullable = false, unique = true)
    private Compte compte;
}