IMPORT REACT, { USESTATE, USEEFFECT, USEMEMO } FROM 'REACT';
IMPORT STYLES FROM '../STYLES/MEDICINES.MODULE.CSS';

CONST DOSE_SLOTS = [
  { KEY:'MORNING', LABEL:'MORNING', ICON:'🌅' },
  { KEY:'NOON',    LABEL:'NOON',    ICON:'☀️' },
  { KEY:'NIGHT',   LABEL:'NIGHT',   ICON:'🌙' },
];

TYPE MEDICINE = {
  USER_ID:          NUMBER;
  MEDICINE_ID:      NUMBER;
  MEDICINE_NAME:    STRING;
  MEDICINE_TYPE:    STRING;
  DESCRIPTION:      STRING;
  FREQUENCY:        STRING;
  DOSAGE:           STRING;
  DOSES_TAKEN:      NUMBER;
  START_DATE:       STRING;
  END_DATE:         STRING | NULL;
  REMINDER_TIME:    STRING | NULL;
  PRESCRIBED_BY:    STRING | NULL;
  IS_COMPLETED:     BOOLEAN;
  DAILY_DOSES:      NUMBER;
  DOSES_REMAINING:  NUMBER;
  DAYS_REMAINING:   NUMBER | NULL;
  IS_OVERDUE:       BOOLEAN;
};

CONST TYPE_CLASS: RECORD<STRING, STRING> = {
  TABLET:    STYLES.TYPETABLET,
  CAPSULE:   STYLES.TYPECAPSULE,
  SYRUP:     STYLES.TYPESYRUP,
  INJECTION: STYLES.TYPEINJECTION,
  INHALER:   STYLES.TYPEINHALER,
  DROPS:     STYLES.TYPEDROPS,
};

FUNCTION PARSEFREQ(FREQ: STRING): [NUMBER, NUMBER, NUMBER] {
  CONST PARTS = FREQ?.SPLIT('+').MAP(NUMBER) ?? [0,0,0];
  RETURN [PARTS[0]??0, PARTS[1]??0, PARTS[2]??0];
}

EXPORT DEFAULT FUNCTION MEDICINES({ USER }: { USER: ANY }) {
  CONST [TAKES, SETTAKES]             = USESTATE<MEDICINE[]>([]);
  CONST [MEDICINESLIST, SETMEDICINESLIST] = USESTATE<ANY[]>([]);
  CONST [LOADING, SETLOADING]         = USESTATE(TRUE);
  CONST [SAVING, SETSAVING]           = USESTATE(FALSE);
  CONST [FILTER, SETFILTER]           = USESTATE<'ALL'|'ONGOING'|'COMPLETED'>('ALL');
  CONST [FORMERROR, SETFORMERROR]     = USESTATE('');
  CONST [DOSEERRORS, SETDOSEERRORS]   = USESTATE<RECORD<NUMBER,STRING>>({});

  CONST TODAY = NEW DATE().TOISOSTRING().SPLIT('T')[0];

  CONST [FORMDATA, SETFORMDATA] = USESTATE({
    MEDICINE_ID:   '',
    FREQUENCY:     '',
    DOSAGE:        '',
    START_DATE:    TODAY,
    END_DATE:      '',
    REMINDER_TIME: '',
    PRESCRIBED_BY: '',
  });

  USEEFFECT(() => { FETCHDATA(); }, [USER.USER_ID]);

  CONST FETCHDATA = ASYNC () => {
    TRY {
      CONST [TAKESRES, MEDSRES] = AWAIT PROMISE.ALL([
        FETCH(`/API/TAKES/${USER.USER_ID}`),
        FETCH('/API/MEDICINES')
      ]);
      CONST TAKESDATA = AWAIT TAKESRES.JSON();
      CONST MEDSDATA  = AWAIT MEDSRES.JSON();
      SETTAKES(ARRAY.ISARRAY(TAKESDATA) ? TAKESDATA : []);
      SETMEDICINESLIST(ARRAY.ISARRAY(MEDSDATA) ? MEDSDATA : []);
      IF (ARRAY.ISARRAY(MEDSDATA) && MEDSDATA.LENGTH > 0)
        SETFORMDATA(PREV => ({ ...PREV, MEDICINE_ID: MEDSDATA[0].MEDICINE_ID.TOSTRING() }));
    } CATCH (E) { CONSOLE.ERROR(E); }
    FINALLY { SETLOADING(FALSE); }
  };

  CONST HANDLESUBMIT = ASYNC (E: REACT.FORMEVENT) => {
    E.PREVENTDEFAULT();
    SETFORMERROR('');
    // VALIDATE FREQUENCY FORMAT CLIENT-SIDE
    IF (!/^\D+\+\D+\+\D+$/.TEST(FORMDATA.FREQUENCY.TRIM())) {
      SETFORMERROR('FREQUENCY MUST BE IN FORMAT A+B+C (E.G. 1+0+1, 2+1+2)');
      RETURN;
    }
    IF (!FORMDATA.DOSAGE || ISNAN(NUMBER(FORMDATA.DOSAGE)) || NUMBER(FORMDATA.DOSAGE) <= 0) {
      SETFORMERROR('DOSAGE MUST BE A POSITIVE NUMBER');
      RETURN;
    }
    SETSAVING(TRUE);
    TRY {
      CONST RES = AWAIT FETCH('/API/TAKES', {
        METHOD: 'POST',
        HEADERS: { 'CONTENT-TYPE': 'APPLICATION/JSON' },
        BODY: JSON.STRINGIFY({
          USER_ID:       USER.USER_ID,
          MEDICINE_ID:   PARSEINT(FORMDATA.MEDICINE_ID),
          FREQUENCY:     FORMDATA.FREQUENCY.TRIM(),
          DOSAGE:        FORMDATA.DOSAGE,
          START_DATE:    FORMDATA.START_DATE,
          END_DATE:      FORMDATA.END_DATE || NULL,
          REMINDER_TIME: FORMDATA.REMINDER_TIME || NULL,
          PRESCRIBED_BY: FORMDATA.PRESCRIBED_BY || NULL,
        })
      });
      CONST DATA = AWAIT RES.JSON();
      IF (!RES.OK) { SETFORMERROR(DATA.ERROR ?? 'SOMETHING WENT WRONG.'); RETURN; }
      SETFORMDATA(PREV => ({
        ...PREV, FREQUENCY:'', DOSAGE:'',
        END_DATE:'', REMINDER_TIME:'', PRESCRIBED_BY:'',
        START_DATE: TODAY,
      }));
      AWAIT FETCHDATA();
    } CATCH (E) { CONSOLE.ERROR(E); }
    FINALLY { SETSAVING(FALSE); }
  };

  // ── MARK A DOSE TAKEN ─────────────────────────────────────
  CONST HANDLEDOSE = ASYNC (MED: MEDICINE, SLOTINDEX: NUMBER) => {
    CONST [M, N, NI] = PARSEFREQ(MED.FREQUENCY);
    CONST SLOTVAL = [M, N, NI][SLOTINDEX];

    // CLEAR PREVIOUS ERROR FOR THIS MEDICINE
    SETDOSEERRORS(PREV => ({ ...PREV, [MED.MEDICINE_ID]: '' }));

    IF (SLOTVAL === 0) {
      SETDOSEERRORS(PREV => ({
        ...PREV,
        [MED.MEDICINE_ID]: `NO DOSE SCHEDULED FOR ${DOSE_SLOTS[SLOTINDEX].LABEL}`
      }));
      RETURN;
    }

    IF (MED.DOSES_REMAINING <= 0) {
      SETDOSEERRORS(PREV => ({
        ...PREV,
        [MED.MEDICINE_ID]: 'ALL DOSES ALREADY COMPLETED'
      }));
      RETURN;
    }

    SETSAVING(TRUE);
    TRY {
      CONST RES = AWAIT FETCH(
        `/API/TAKES/DOSE/${USER.USER_ID}/${MED.MEDICINE_ID}`,
        { METHOD:'PATCH', HEADERS:{'CONTENT-TYPE':'APPLICATION/JSON'} }
      );
      CONST DATA = AWAIT RES.JSON();
      IF (!RES.OK) {
        SETDOSEERRORS(PREV => ({ ...PREV, [MED.MEDICINE_ID]: DATA.ERROR ?? 'ERROR' }));
        RETURN;
      }
      AWAIT FETCHDATA();
    } CATCH (E) { CONSOLE.ERROR(E); }
    FINALLY { SETSAVING(FALSE); }
  };

  // ── MARK MEDICINE COMPLETE MANUALLY ──────────────────────
  CONST HANDLECOMPLETE = ASYNC (MED: MEDICINE) => {
    SETSAVING(TRUE);
    TRY {
      AWAIT FETCH(
        `/API/TAKES/COMPLETE/${USER.USER_ID}/${MED.MEDICINE_ID}`,
        { METHOD:'PATCH', HEADERS:{'CONTENT-TYPE':'APPLICATION/JSON'} }
      );
      AWAIT FETCHDATA();
    } CATCH (E) { CONSOLE.ERROR(E); }
    FINALLY { SETSAVING(FALSE); }
  };

  // ── FILTERED LIST ─────────────────────────────────────────
  CONST FILTERED = USEMEMO(() => {
    IF (FILTER === 'COMPLETED') RETURN TAKES.FILTER(T => T.IS_COMPLETED);
    IF (FILTER === 'ONGOING')   RETURN TAKES.FILTER(T => !T.IS_COMPLETED);
    RETURN TAKES;
  }, [TAKES, FILTER]);

  // HERO STATS
  CONST ONGOING   = TAKES.FILTER(T => !T.IS_COMPLETED).LENGTH;
  CONST COMPLETED = TAKES.FILTER(T => T.IS_COMPLETED).LENGTH;
  CONST OVERDUE   = TAKES.FILTER(T => T.IS_OVERDUE).LENGTH;

  IF (LOADING) RETURN (
    <DIV CLASSNAME={STYLES.ROOT}>
      <STYLE>{`@KEYFRAMES DOT{0%,100%{OPACITY:.3}50%{OPACITY:1}}`}</STYLE>
      <DIV CLASSNAME={STYLES.LOADINGWRAP}>
        <DIV CLASSNAME={STYLES.LOADINGRING} />
        <P CLASSNAME={STYLES.LOADINGTEXT}>LOADING YOUR MEDICINES…</P>
        <DIV CLASSNAME={STYLES.LOADINGDOTS}>
          {[0,1,2].MAP(I => (
            <SPAN KEY={I} CLASSNAME={STYLES.LOADINGDOT}
              STYLE={{ ANIMATION:`DOT 1.2S EASE-IN-OUT ${I*.2}S INFINITE` }} />
          ))}
        </DIV>
      </DIV>
    </DIV>
  );

  RETURN (
    <DIV CLASSNAME={STYLES.ROOT}>

      {SAVING && (
        <DIV CLASSNAME={STYLES.SAVINGOVERLAY}>
          <DIV CLASSNAME={STYLES.SAVINGCARD}>
            <DIV CLASSNAME={STYLES.SAVINGRING} />
            <P CLASSNAME={STYLES.SAVINGTEXT}>UPDATING…</P>
            <P CLASSNAME={STYLES.SAVINGSUB}>PLEASE WAIT A MOMENT</P>
          </DIV>
        </DIV>
      )}

      <DIV CLASSNAME={STYLES.CONTAINER}>

        {/* ── HERO ── */}
        <DIV CLASSNAME={STYLES.HERO}>
          <SPAN CLASSNAME={STYLES.HEROBADGE}>MEDICINE TRACKER</SPAN>
          <H1 CLASSNAME={STYLES.HEROTITLE}>YOUR <EM>MEDICINES</EM></H1>
          <P CLASSNAME={STYLES.HEROSUB}>TRACK DOSES, STAY ON SCHEDULE, COMPLETE YOUR COURSE.</P>
          <DIV CLASSNAME={STYLES.HEROSTATS}>
            <DIV>
              <SPAN CLASSNAME={STYLES.HEROSTATNUM}>{TAKES.LENGTH}</SPAN>
              <SPAN CLASSNAME={STYLES.HEROSTATLBL}>TOTAL</SPAN>
            </DIV>
            <DIV>
              <SPAN CLASSNAME={STYLES.HEROSTATNUM}>{ONGOING}</SPAN>
              <SPAN CLASSNAME={STYLES.HEROSTATLBL}>ONGOING</SPAN>
            </DIV>
            <DIV>
              <SPAN CLASSNAME={STYLES.HEROSTATNUM}>{COMPLETED}</SPAN>
              <SPAN CLASSNAME={STYLES.HEROSTATLBL}>COMPLETED</SPAN>
            </DIV>
            <DIV>
              <SPAN CLASSNAME={STYLES.HEROSTATNUM}>{OVERDUE}</SPAN>
              <SPAN CLASSNAME={STYLES.HEROSTATLBL}>OVERDUE</SPAN>
            </DIV>
          </DIV>
        </DIV>

        {/* ── ADD MEDICINE ── */}
        <DIV CLASSNAME={STYLES.CARD}>
          <H2 CLASSNAME={STYLES.CARDTITLE}>ADD MEDICINE</H2>
          {FORMERROR && <DIV CLASSNAME={STYLES.ERRORBANNER}>{FORMERROR}</DIV>}

          <FORM ONSUBMIT={HANDLESUBMIT}>
            <DIV STYLE={{ DISPLAY:'GRID', GRIDTEMPLATECOLUMNS:'1FR 1FR',
              GAP:16, MARGINBOTTOM:16 }}>

              <DIV STYLE={{ GRIDCOLUMN:'1/-1' }}>
                <LABEL CLASSNAME={STYLES.LABEL}>MEDICINE</LABEL>
                <SELECT CLASSNAME={STYLES.SELECT} VALUE={FORMDATA.MEDICINE_ID}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, MEDICINE_ID: E.TARGET.VALUE })}
                  DISABLED={SAVING} REQUIRED>
                  {MEDICINESLIST.MAP(M => (
                    <OPTION KEY={M.MEDICINE_ID} VALUE={M.MEDICINE_ID}>
                      {M.MEDICINE_NAME} ({M.MEDICINE_TYPE})
                    </OPTION>
                  ))}
                </SELECT>
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>
                  FREQUENCY
                  <SPAN STYLE={{ TEXTTRANSFORM:'NONE', FONTWEIGHT:400,
                    COLOR:'#94A3B8', MARGINLEFT:6 }}>
                    (MORNING+NOON+NIGHT)
                  </SPAN>
                </LABEL>
                <INPUT TYPE="TEXT" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.FREQUENCY}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, FREQUENCY: E.TARGET.VALUE })}
                  PLACEHOLDER="E.G. 1+0+1"
                  DISABLED={SAVING} REQUIRED />
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>TOTAL DOSAGE (NUMBER OF DOSES)</LABEL>
                <INPUT TYPE="NUMBER" MIN="1" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.DOSAGE}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, DOSAGE: E.TARGET.VALUE })}
                  PLACEHOLDER="E.G. 30"
                  DISABLED={SAVING} REQUIRED />
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>START DATE</LABEL>
                <INPUT TYPE="DATE" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.START_DATE}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, START_DATE: E.TARGET.VALUE })}
                  DISABLED={SAVING} REQUIRED />
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>
                  END DATE{' '}
                  <SPAN STYLE={{ TEXTTRANSFORM:'NONE', COLOR:'#CBD5E1', FONTWEIGHT:400 }}>
                    (OPTIONAL)
                  </SPAN>
                </LABEL>
                <INPUT TYPE="DATE" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.END_DATE}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, END_DATE: E.TARGET.VALUE })}
                  DISABLED={SAVING} />
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>
                  REMINDER TIME{' '}
                  <SPAN STYLE={{ TEXTTRANSFORM:'NONE', COLOR:'#CBD5E1', FONTWEIGHT:400 }}>
                    (OPTIONAL)
                  </SPAN>
                </LABEL>
                <INPUT TYPE="TIME" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.REMINDER_TIME}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, REMINDER_TIME: E.TARGET.VALUE })}
                  DISABLED={SAVING} />
              </DIV>

              <DIV>
                <LABEL CLASSNAME={STYLES.LABEL}>
                  PRESCRIBED BY{' '}
                  <SPAN STYLE={{ TEXTTRANSFORM:'NONE', COLOR:'#CBD5E1', FONTWEIGHT:400 }}>
                    (OPTIONAL)
                  </SPAN>
                </LABEL>
                <INPUT TYPE="TEXT" CLASSNAME={STYLES.INPUT}
                  VALUE={FORMDATA.PRESCRIBED_BY}
                  ONCHANGE={E => SETFORMDATA({ ...FORMDATA, PRESCRIBED_BY: E.TARGET.VALUE })}
                  PLACEHOLDER="E.G. DR. SMITH"
                  DISABLED={SAVING} />
              </DIV>

            </DIV>

            <BUTTON TYPE="SUBMIT" CLASSNAME={STYLES.BTN} DISABLED={SAVING}>
              {SAVING
                ? <><SPAN CLASSNAME={STYLES.SPINNERINLINE} /> ADDING…</>
                : '+ ADD MEDICINE'}
            </BUTTON>
          </FORM>
        </DIV>

        {/* ── MEDICINE LIST ── */}
        <DIV CLASSNAME={STYLES.CARD}>
          <DIV STYLE={{ DISPLAY:'FLEX', JUSTIFYCONTENT:'SPACE-BETWEEN',
            ALIGNITEMS:'CENTER', MARGINBOTTOM:20 }}>
            <H2 CLASSNAME={STYLES.CARDTITLE} STYLE={{ MARGIN:0 }}>YOUR MEDICINES</H2>
            <DIV CLASSNAME={STYLES.FILTERROW} STYLE={{ MARGIN:0 }}>
              {(['ALL','ONGOING','COMPLETED'] AS CONST).MAP(F => (
                <BUTTON KEY={F}
                  CLASSNAME={`${STYLES.FILTERBTN} ${FILTER===F ? STYLES.FILTERBTNACTIVE:''}`}
                  ONCLICK={() => SETFILTER(F)}>
                  {F.CHARAT(0).TOUPPERCASE() + F.SLICE(1)}
                </BUTTON>
              ))}
            </DIV>
          </DIV>

          <DIV CLASSNAME={STYLES.MEDGRID}>
            {FILTERED.LENGTH === 0 ? (
              <P CLASSNAME={STYLES.EMPTYTEXT}>
                {FILTER === 'ALL'
                  ? 'NO MEDICINES ADDED YET.'
                  : `NO ${FILTER} MEDICINES.`}
              </P>
            ) : (
              FILTERED.MAP(MED => {
                CONST [M, N, NI] = PARSEFREQ(MED.FREQUENCY);
                CONST TOTALDOSAGE = PARSEINT(MED.DOSAGE);
                CONST PCT = MATH.MIN((MED.DOSES_TAKEN / TOTALDOSAGE) * 100, 100);
                CONST DOSEERR = DOSEERRORS[MED.MEDICINE_ID];

                RETURN (
                  <DIV KEY={MED.MEDICINE_ID} CLASSNAME={STYLES.MEDCARD}>

                    {/* HEADER */}
                    <DIV CLASSNAME={STYLES.MEDCARDHEADER}>
                      <DIV>
                        <P CLASSNAME={STYLES.MEDNAME}>{MED.MEDICINE_NAME}</P>
                        {MED.PRESCRIBED_BY && (
                          <P STYLE={{ FONTSIZE:11, COLOR:'#94A3B8', MARGIN:'2PX 0 0' }}>
                            DR. {MED.PRESCRIBED_BY}
                          </P>
                        )}
                      </DIV>
                      <SPAN CLASSNAME={`${STYLES.MEDTYPE} ${TYPE_CLASS[MED.MEDICINE_TYPE] ?? ''}`}>
                        {MED.MEDICINE_TYPE}
                      </SPAN>
                    </DIV>

                    <DIV CLASSNAME={STYLES.MEDCARDBODY}>

                      {/* DESCRIPTION */}
                      {MED.DESCRIPTION && (
                        <P CLASSNAME={STYLES.MEDDESC}>{MED.DESCRIPTION}</P>
                      )}

                      {/* FREQUENCY + DAILY DOSES */}
                      <DIV CLASSNAME={STYLES.MEDROW}>
                        <SPAN CLASSNAME={STYLES.MEDROWLABEL}>FREQUENCY</SPAN>
                        <SPAN CLASSNAME={STYLES.MEDROWVALUE}>
                          {MED.FREQUENCY}
                          <SPAN STYLE={{ FONTWEIGHT:400, COLOR:'#94A3B8',
                            FONTSIZE:11, MARGINLEFT:6 }}>
                            ({MED.DAILY_DOSES}/DAY)
                          </SPAN>
                        </SPAN>
                      </DIV>

                      {/* DOSES PROGRESS */}
                      <DIV CLASSNAME={STYLES.PROGRESSWRAP}>
                        <DIV CLASSNAME={STYLES.PROGRESSLABEL}>
                          <SPAN>{MED.DOSES_TAKEN} TAKEN</SPAN>
                          <SPAN>{MED.DOSES_REMAINING} REMAINING</SPAN>
                        </DIV>
                        <DIV CLASSNAME={STYLES.PROGRESSBAR}>
                          <DIV
                            CLASSNAME={`${STYLES.PROGRESSFILL} ${MED.IS_COMPLETED ? STYLES.PROGRESSFILLCOMPLETE:''}`}
                            STYLE={{ WIDTH:`${PCT}%` }}
                          />
                        </DIV>
                        <DIV STYLE={{ FONTSIZE:10, COLOR:'#94A3B8', MARGINTOP:3,
                          TEXTALIGN:'RIGHT' }}>
                          {MED.DOSES_TAKEN} / {TOTALDOSAGE} DOSES
                        </DIV>
                      </DIV>

                      {/* DURATION */}
                      <DIV CLASSNAME={STYLES.MEDROW}>
                        <SPAN CLASSNAME={STYLES.MEDROWLABEL}>DURATION</SPAN>
                        <SPAN CLASSNAME={STYLES.MEDROWVALUE} STYLE={{ FONTSIZE:12 }}>
                          {NEW DATE(MED.START_DATE).TOLOCALEDATESTRING('EN-US',{
                            MONTH:'SHORT', DAY:'NUMERIC'
                          })}
                          {MED.END_DATE && ` → ${NEW DATE(MED.END_DATE).TOLOCALEDATESTRING('EN-US',{
                            MONTH:'SHORT', DAY:'NUMERIC'
                          })}`}
                        </SPAN>
                      </DIV>

                      {/* DAYS REMAINING */}
                      {MED.DAYS_REMAINING !== NULL && !MED.IS_COMPLETED && (
                        <DIV CLASSNAME={STYLES.MEDROW}>
                          <SPAN CLASSNAME={STYLES.MEDROWLABEL}>DAYS LEFT</SPAN>
                          <SPAN CLASSNAME={STYLES.MEDROWVALUE}
                            STYLE={{ COLOR: MED.DAYS_REMAINING <= 3 ? '#EF4444' : '#0F172A' }}>
                            {MED.DAYS_REMAINING > 0
                              ? `${MED.DAYS_REMAINING} DAY${MED.DAYS_REMAINING!==1?'S':''}`
                              : 'DUE TODAY'}
                          </SPAN>
                        </DIV>
                      )}

                      {/* STATUS BANNERS */}
                      {MED.IS_OVERDUE && (
                        <DIV CLASSNAME={STYLES.OVERDUEBANNER}>
                          🔴 OVERDUE — END DATE PASSED BUT COURSE NOT COMPLETE
                        </DIV>
                      )}
                      {!MED.IS_COMPLETED && !MED.IS_OVERDUE &&
                       MED.DAYS_REMAINING !== NULL && MED.DAYS_REMAINING <= 3 && (
                        <DIV CLASSNAME={STYLES.WARNINGBANNER}>
                          ⚠ ONLY {MED.DAYS_REMAINING} DAY{MED.DAYS_REMAINING!==1?'S':''} LEFT
                        </DIV>
                      )}
                      {MED.IS_COMPLETED && (
                        <DIV CLASSNAME={STYLES.COMPLETEBANNER}>
                          ✓ COURSE COMPLETE — {MED.DOSES_TAKEN} DOSES TAKEN
                        </DIV>
                      )}

                      {/* DOSE ERROR */}
                      {DOSEERR && (
                        <DIV CLASSNAME={STYLES.ERRORBANNER} STYLE={{ MARGIN:0 }}>
                          {DOSEERR}
                        </DIV>
                      )}

                      {/* DOSE BUTTONS — ONLY FOR ONGOING */}
                      {!MED.IS_COMPLETED && (
                        <DIV CLASSNAME={STYLES.DOSEROW}>
                          {DOSE_SLOTS.MAP((SLOT, IDX) => {
                            CONST VAL = [M, N, NI][IDX];
                            RETURN (
                              <BUTTON
                                KEY={SLOT.KEY}
                                CLASSNAME={`${STYLES.DOSEBTN} ${
                                  VAL === 0 ? STYLES.DOSEBTNZERO : ''
                                }`}
                                ONCLICK={() => HANDLEDOSE(MED, IDX)}
                                DISABLED={VAL === 0 || SAVING}
                                TITLE={VAL === 0
                                  ? `NO DOSE AT ${SLOT.LABEL}`
                                  : `TAKE ${SLOT.LABEL} DOSE (${VAL}×)`}
                              >
                                <SPAN CLASSNAME={STYLES.DOSEBTNICON}>{SLOT.ICON}</SPAN>
                                <SPAN>{SLOT.LABEL}</SPAN>
                                <SPAN STYLE={{ FONTSIZE:10, COLOR: VAL===0 ? '#CBD5E1':'#FB7185' }}>
                                  {VAL}×
                                </SPAN>
                              </BUTTON>
                            );
                          })}
                        </DIV>
                      )}

                      {/* MARK COMPLETE BUTTON */}
                      {!MED.IS_COMPLETED && (
                        <BUTTON
                          CLASSNAME={STYLES.COMPLETEBTN}
                          ONCLICK={() => HANDLECOMPLETE(MED)}
                          DISABLED={SAVING}
                        >
                          ✓ MARK COURSE COMPLETE
                        </BUTTON>
                      )}

                    </DIV>
                  </DIV>
                );
              })
            )}
          </DIV>
        </DIV>

      </DIV>
    </DIV>
  );
}