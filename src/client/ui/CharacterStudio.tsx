import { Canvas, useFrame } from "@react-three/fiber";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import {
  type Appearance,
  GENDERS,
  SKIN_COUNT,
} from "../../shared/protocol/index.js";
import { setCharacterPreference } from "../characters/appearance-store.js";
import { type CatalogEntry, PICKER_ORDER, SKINS } from "../characters/skins.js";
import { useLocale } from "../i18n.js";
import { CharacterFigure } from "../scene/monopoly-models.js";
import { useResolvedReducedMotion } from "../settings/store.js";
import Icon from "./Icon.js";
import { useCharacterPortrait } from "./PlayerAvatar.js";
import "./CharacterStudio.css";

const START_ANGLE = -0.5;

type Yaw = { angle: number; dragging: boolean; lastX: number };

/** The chosen look turning slowly on a stand; drag to turn it by hand. */
function Turntable({
  appearance,
  yaw,
  spin,
}: {
  appearance: Appearance;
  yaw: React.RefObject<Yaw>;
  spin: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (spin && !yaw.current.dragging)
      yaw.current.angle += Math.min(delta, 0.1) * 0.42;
    if (group.current) group.current.rotation.y = yaw.current.angle;
  });
  return (
    <group ref={group}>
      <mesh position={[0, 0.03, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.06, 40]} />
        <meshStandardMaterial color="#fffaf0" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.064, 0]}>
        <cylinderGeometry args={[0.18, 0.19, 0.012, 40]} />
        <meshStandardMaterial
          color="#f5cb5c"
          roughness={0.24}
          metalness={0.8}
        />
      </mesh>
      <CharacterFigure appearance={appearance} animated={spin} />
    </group>
  );
}

function rarityLabel(t: ReturnType<typeof useLocale>["t"], skin: CatalogEntry) {
  if (skin.rarity === "legendary")
    return t("Légendaire", "Legendary", "Huyền thoại");
  if (skin.rarity === "rare") return t("Rare", "Rare", "Hiếm");
  return t("Classique", "Classic", "Thường");
}

function SkinChoice({
  skin,
  index,
  gender,
  selected,
  onPick,
}: {
  skin: CatalogEntry;
  index: number;
  gender: Appearance["gender"];
  selected: boolean;
  onPick: (skin: number) => void;
}) {
  const { t } = useLocale();
  const portrait = useCharacterPortrait({ gender, skin: index });
  const [fr, en, vi] = skin.name;
  return (
    <label
      className="skin-choice"
      data-rarity={skin.rarity}
      data-selected={selected || undefined}
      title={t(fr, en, vi)}
    >
      <input
        type="radio"
        name="character-skin"
        value={index}
        checked={selected}
        onChange={() => onPick(index)}
      />
      {portrait ? (
        <img src={portrait} alt="" />
      ) : (
        <span
          className="skin-swatch"
          style={{
            background: `linear-gradient(135deg, ${skin.colors.main} 55%, ${skin.colors.trim} 55%)`,
          }}
        />
      )}
      <span className="sr-only">{t(fr, en, vi)}</span>
    </label>
  );
}

/**
 * Choose gender and a character. The choice is saved on this device
 * and worn in every room; the room shows it to everyone.
 */
export default function CharacterStudio({
  initial,
  onClose,
}: {
  initial: Appearance;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const reducedMotion = useResolvedReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Appearance>(initial);
  const yaw = useRef<Yaw>({ angle: START_ANGLE, dragging: false, lastX: 0 });
  const skin = SKINS[draft.skin] ?? SKINS[0];
  const [fr, en, vi] = skin.name;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function drag(event: ReactPointerEvent<HTMLDivElement>) {
    if (!yaw.current.dragging) return;
    yaw.current.angle += (event.clientX - yaw.current.lastX) * 0.012;
    yaw.current.lastX = event.clientX;
  }

  function save() {
    setCharacterPreference(draft);
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="character-studio"
      aria-labelledby="character-studio-heading"
      onCancel={onClose}
      onClose={onClose}
    >
      <div className="help-top">
        <h2 id="character-studio-heading">
          {t("Votre personnage", "Your character", "Nhân vật của bạn")}
        </h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Fermer", "Close", "Đóng")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="studio-body">
        <section className="studio-stage">
          <div
            className="studio-canvas"
            onPointerDown={(event) => {
              yaw.current.dragging = true;
              yaw.current.lastX = event.clientX;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={drag}
            onPointerUp={() => {
              yaw.current.dragging = false;
            }}
            onPointerCancel={() => {
              yaw.current.dragging = false;
            }}
          >
            <Canvas
              shadows={{ type: THREE.PCFShadowMap }}
              dpr={[1, 2]}
              camera={{ position: [0, 0.42, 1.3], fov: 30 }}
              gl={{
                antialias: true,
                alpha: true,
                toneMapping: THREE.NeutralToneMapping,
              }}
              onCreated={({ camera }) => camera.lookAt(0, 0.3, 0)}
            >
              <hemisphereLight args={["#fffaf9", "#efd8db", 1.4]} />
              <directionalLight
                position={[-0.75, 1, 1.1]}
                intensity={2.45}
                castShadow
              />
              <directionalLight
                position={[1, 1, -1]}
                intensity={2.3}
                color="#bfe8ff"
              />
              <Turntable appearance={draft} yaw={yaw} spin={!reducedMotion} />
            </Canvas>
          </div>
          <p className="studio-name">
            <strong>{t(fr, en, vi)}</strong>
            <span data-rarity={skin.rarity}>{rarityLabel(t, skin)}</span>
          </p>
          {!skin.model && (
            <fieldset className="studio-gender">
              <legend>{t("Genre", "Gender", "Giới tính")}</legend>
              {GENDERS.map((gender) => (
                <label
                  key={gender}
                  data-selected={draft.gender === gender || undefined}
                >
                  <input
                    type="radio"
                    name="character-gender"
                    value={gender}
                    checked={draft.gender === gender}
                    onChange={() =>
                      setDraft((current) => ({ ...current, gender }))
                    }
                  />
                  {gender === "male"
                    ? t("Homme", "Male", "Nam")
                    : t("Femme", "Female", "Nữ")}
                </label>
              ))}
            </fieldset>
          )}
        </section>
        <fieldset className="studio-skins">
          <legend>
            {t(
              `Tenue (${SKIN_COUNT})`,
              `Skin (${SKIN_COUNT})`,
              `Trang phục (${SKIN_COUNT})`,
            )}
          </legend>
          <div className="skin-grid">
            {PICKER_ORDER.map((index) => (
              <SkinChoice
                key={SKINS[index].id}
                skin={SKINS[index]}
                index={index}
                gender={draft.gender}
                selected={draft.skin === index}
                onPick={(next) => {
                  yaw.current.angle = START_ANGLE;
                  setDraft((current) => ({ ...current, skin: next }));
                }}
              />
            ))}
          </div>
        </fieldset>
      </div>
      <div className="studio-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          {t("Annuler", "Cancel", "Hủy")}
        </button>
        <button type="button" className="button primary" onClick={save}>
          <Icon name="check" />
          {t("Enregistrer", "Save", "Lưu nhân vật")}
        </button>
      </div>
    </dialog>
  );
}
