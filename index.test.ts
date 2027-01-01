import {expect,test} from 'vitest';
import {ema,rsi,sma} from '.';
test('sma',()=>expect(sma([1,2,3,4],2)).toEqual([null,1.5,2.5,3.5]));
test('ema of a flat series is flat',()=>expect(ema([5,5,5],3)).toEqual([5,5,5]));
test('rsi of only gains is 100',()=>expect(rsi([1,2,3],14)[2]).toBe(100));
