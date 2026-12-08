package tn.devtec.stages.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "tache_modele")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TacheModele {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 150)
    private String libelle;
}
