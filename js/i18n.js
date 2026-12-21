// 文言（日本語・英語・韓国語）
export const TXT = {
  ja: {
    title: '暴走列車を|止めろ', sub: 'TRAIN STOPPER', tag: '力尽きて吹っ飛んだおっさんを巨大マットレスで打ち返し、もう一度列車にぶつけて止める', start: 'はじめる',
    how: [
      ['おっさん6人が列車を押している', '時速80kmの暴走列車。力尽きた人から手前へ吹っ飛んでくる'],
      ['画面を左右になぞってマットレスを動かす', '地面の輪の上で受けると、列車へ打ち返されてまた押す。真ん中で受けるほど強くぶつかる'],
      ['300mの赤い線までに止めれば成功', '取り逃した人は戻ってこない。全員いなくなったら止められない'],
    ], next: '次へ', go: 'はじめる',
    res: { okT: '停止成功', ngT: '停止失敗', report: '実験結果報告書', stopAt: '停止位置', vLeft: '止めきれなかった速さ', catches: '打ち返した回数', best: '最大連続', misses: '取り逃し', left: '残ったおっさん', time: '時間', recs: '自己ベスト', recStop: '最短停止', recBest: '最大連続', newBest: '自己ベスト更新', perfect: '全員生還', times: '回', why: { stopped: '赤い線の手前で止まった', overrun: '赤い線を越えた', allout: 'おっさんが全員いなくなった' } },
    again: 'もう一回',
    shareText: (r) => r.ok ? `暴走列車を${r.stop}mで止めた（打ち返し${r.catches}回・最大${r.best}連続${r.perfect ? '・全員生還' : ''}）` : `暴走列車を止められなかった……（打ち返し${r.catches}回・最大${r.best}連続）`,
    by: '作 @ktomo_dev', loading: '試験線を準備中',
  },
  en: {
    title: 'TRAIN STOPPER', sub: 'Stop the runaway train', tag: 'Office guys get blasted off the train. Bounce them back with a giant mattress and slam them into it again.', start: 'Start',
    how: [
      ['Six office guys are pushing the train', 'An 80 km/h runaway train. When one runs out of strength, he flies toward you'],
      ['Slide left and right to move the mattress', 'Catch him on the ring on the ground and he bounces back to push again. Dead center means a harder slam'],
      ['Stop it before the red line at 300 m', 'Anyone you miss is gone. Lose everyone and nothing can stop it'],
    ], next: 'Next', go: 'Start',
    res: { okT: 'STOPPED', ngT: 'FAILED', report: 'Experiment report', stopAt: 'Stopped at', vLeft: 'Speed left', catches: 'Bounce-backs', best: 'Best streak', misses: 'Missed', left: 'Guys left', time: 'Time', recs: 'Best', recStop: 'Shortest stop', recBest: 'Best streak', newBest: 'New best', perfect: 'Nobody lost', times: '', why: { stopped: 'Stopped before the red line', overrun: 'Crossed the red line', allout: 'Every guy is gone' } },
    again: 'Play again',
    shareText: (r) => r.ok ? `Stopped the runaway train at ${r.stop} m (${r.catches} bounce-backs, best streak ${r.best}${r.perfect ? ', nobody lost' : ''})` : `Could not stop the runaway train... (${r.catches} bounce-backs, best streak ${r.best})`,
    by: 'by @ktomo_dev', loading: 'Preparing the test track',
  },
  ko: {
    title: '폭주 열차를 |멈춰라', sub: 'TRAIN STOPPER', tag: '힘이 빠져 날아간 아저씨를 거대 매트리스로 되받아쳐 다시 열차에 부딪혀 멈춘다', start: '시작',
    how: [
      ['아저씨 6명이 열차를 밀고 있다', '시속 80km 폭주 열차. 힘이 다한 사람부터 앞쪽으로 날아온다'],
      ['화면을 좌우로 밀어 매트리스를 움직인다', '바닥의 원 위에서 받으면 열차로 되튕겨 다시 민다. 가운데로 받을수록 세게 부딪힌다'],
      ['300m 빨간 선 전에 멈추면 성공', '놓친 사람은 돌아오지 않는다. 모두 사라지면 멈출 수 없다'],
    ], next: '다음', go: '시작',
    res: { okT: '정지 성공', ngT: '정지 실패', report: '실험 결과 보고서', stopAt: '정지 위치', vLeft: '남은 속도', catches: '되받아친 횟수', best: '최대 연속', misses: '놓침', left: '남은 아저씨', time: '시간', recs: '자기 최고', recStop: '최단 정지', recBest: '최대 연속', newBest: '자기 최고 갱신', perfect: '전원 생존', times: '회', why: { stopped: '빨간 선 앞에서 멈췄다', overrun: '빨간 선을 넘었다', allout: '아저씨가 모두 사라졌다' } },
    again: '한 번 더',
    shareText: (r) => r.ok ? `폭주 열차를 ${r.stop}m에서 멈췄다 (되받아치기 ${r.catches}회, 최대 ${r.best}연속${r.perfect ? ', 전원 생존' : ''})` : `폭주 열차를 멈추지 못했다… (되받아치기 ${r.catches}회, 최대 ${r.best}연속)`,
    by: '제작 @ktomo_dev', loading: '시험선 준비 중',
  },
}
